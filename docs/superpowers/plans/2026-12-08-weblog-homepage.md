# Weblog Homepage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the homepage into a paged weblog stream of posts and beats, newest first, with "read more" truncation.

**Architecture:** Pure helpers in `quartz/util/stream.ts` select and order the entries, page them, truncate them and rebase their links. One `Stream` component renders a page of the stream. The homepage uses it through a `data-embed="stream"` div, and a new `StreamPages` emitter uses it for `/page/2…N`. `quartz.layout.ts` hides the sidebars on stream pages and shows a top row (title, search, dark mode) there instead.

**Tech Stack:** Quartz v4 fork, TypeScript, Preact JSX, hast (`@types/hast`), `node:test` via `tsx --test`, SCSS.

**Spec:** `docs/superpowers/specs/2026-12-08-weblog-homepage-design.md`

## Global Constraints

- Page size: **10** entries. Fallback cut: **150** words.
- Stream membership: slug starts with `posts/` or `beats/`, excluding `posts/index`, `beats/index` and `posts/ai-edits/**`.
- Order: `byDateAndAlphabetical(cfg)` from `quartz/components/PageList.tsx`.
- Page URLs: page 1 is `index`, page n≥2 is `page/<n>`. There is never a `page/1`.
- Copy, verbatim: `read more →`, `← newer`, `older →`, page title `Page N`.
- Marker: an HTML comment whose text, trimmed, is `more` (matches `<!-- more -->` and `<!--more-->`).
- Elements with class `reply-via-email` or `ai-edits-link` never appear in the stream, and never count toward the 150 words.
- Never mutate a file's `htmlAst`: it is the same tree the post's own page renders.
- Post pages, folder pages, tag pages and RSS keep their current behaviour.
- Match the surrounding code style. Keep comments sparse. Run `npx prettier --write` on touched files.

## Review Focus

1. **Shared tree mutation**: truncating or rebasing an entry must leave `page.htmlAst` untouched. Otherwise the post page loses its tail or its email link. Test in Task 2.
2. **Marker past 150 words**: the marker wins, and everything up to it shows even if that's 400 words. Test in Task 2.
3. **Marker or cut at the very end**: if nothing visible follows the cut, there's no "read more". Test in Task 2.
4. **Exact multiple of page size**: 20 entries give 2 pages, not 3, and an empty last page never appears. Test in Task 1.
5. **Relative links on `/`**: a link `../beats/x` inside `posts/foo` must resolve to `/beats/x` when rendered on `index` and on `page/2`. Test in Task 2.

---

### Task 1: Stream selection and paging helpers

**Files:**
- Create: `quartz/util/stream.ts`
- Test: `quartz/util/stream.test.ts`

**Interfaces:**
- Produces:
  - `export const STREAM_PAGE_SIZE = 10`
  - `export function isStreamEntry(f: QuartzPluginData): boolean`
  - `export function streamEntries(cfg: GlobalConfiguration, allFiles: QuartzPluginData[]): QuartzPluginData[]`: filters with `isStreamEntry` and sorts a copy with `byDateAndAlphabetical(cfg)`.
  - `export function streamPageCount(total: number): number`: at least 1.
  - `export function streamPageSlug(n: number): FullSlug`: `1 → "index"`, `n → "page/<n>"`.
  - `export function streamPageNumber(slug: FullSlug): number | undefined`: `"index" → 1`, `"page/<n>"` (n≥2) `→ n`, anything else `→ undefined`.
  - `export function isStreamPage(slug: FullSlug): boolean`: `streamPageNumber(slug) !== undefined`.
  - `export function streamPage(entries: QuartzPluginData[], n: number): QuartzPluginData[]`: the n-th slice of 10.

- [ ] **Step 1: Write the failing tests** in `quartz/util/stream.test.ts` (`node:test` + `node:assert`, like `path.test.ts`):
  - `isStreamEntry`: true for `posts/the-beast` and `beats/1796562399`. False for `posts/index`, `beats/index`, `posts/ai-edits/foo`, `comments/x`, `about` and `index`.
  - `streamEntries`: given a post dated 2026-07-12, a beat dated 2026-12-06 and `about` dated 2026-12-07, returns `[beat, post]`. Build the fake `cfg` with `defaultDateType: "created"` and fake files with `dates: { created, modified, published }`.
  - `streamPageCount`: `0 → 1`, `10 → 1`, `11 → 2`, `20 → 2`.
  - `streamPageSlug` / `streamPageNumber` round-trip for 1, 2 and 13. `streamPageNumber("page/1")`, `("page/x")`, `("posts/index")` and `("page/2/foo")` are all `undefined`.
  - `streamPage`: for 23 entries, page 3 has 3 items and page 4 is empty.

- [ ] **Step 2: Run them to see them fail**

Run: `npx tsx --test quartz/util/stream.test.ts`
Expected: FAIL, the module cannot be found.

- [ ] **Step 3: Implement the helpers listed under Interfaces** in `quartz/util/stream.ts`.

- [ ] **Step 4: Run the tests**

Run: `npx tsx --test quartz/util/stream.test.ts`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add quartz/util/stream.ts quartz/util/stream.test.ts
git commit -m "Add stream selection and paging helpers"
```

### Task 2: Entry truncation and link rebasing

**Files:**
- Modify: `quartz/util/stream.ts`
- Test: `quartz/util/stream.test.ts`

**Interfaces:**
- Consumes: nothing from Task 1 beyond the file.
- Produces:
  - `export const READ_MORE_WORDS = 150`
  - `export function truncateEntry(root: Root, limit = READ_MORE_WORDS): { root: Root; truncated: boolean }` (`Root` from `hast`). The returned root is a new tree.
  - `export function rebaseEntry(root: Root, entrySlug: FullSlug, pageSlug: FullSlug): Root`: returns a new root whose top-level elements went through `normalizeHastElement(el, pageSlug, entrySlug)` from `quartz/util/path.ts`. That function already clones.

Algorithm for `truncateEntry`, top-level children only:
1. Copy `root.children` and remove elements whose `className` contains `reply-via-email` or `ai-edits-link`.
2. If a `comment` child has trimmed value `more`, keep the children before it and drop it and everything after.
3. Otherwise, sum the words (`hast-util-to-string`, split on whitespace, ignoring empty strings) of each child in turn. After the child that brings the total to ≥ `limit`, drop the rest.
4. `truncated` is true only when a dropped child contains an element or non-whitespace text.

- [ ] **Step 1: Write the failing tests.** Build hast fixtures as literal objects (`hastscript` is not a dependency). Use a helper `words(n)` that returns a string of n words.
  - **No marker, short:** 3 paragraphs of 40 words → `truncated === false` and all 3 kept.
  - **No marker, long:** paragraphs of 100, 100 and 100 words → the first 2 are kept and `truncated === true`.
  - **One huge paragraph:** a 400-word `p` followed by a 10-word `p` → the first is kept whole and `truncated === true`.
  - **Figure counts zero:** `p(100)`, `figure>img`, `p(40)`, `p(40)` → `p, figure, p`, then the cut lands after the third child (180 words) and `truncated === true`.
  - **Marker wins past the limit:** `p(300)`, `comment(" more ")`, `p(10)` → `[p(300)]` and `truncated === true`. Also `<!--more-->` (value `"more"`) behaves the same.
  - **Marker at the end:** `p(10)`, `comment("more")`, then the whitespace text `"\n"` → `truncated === false`.
  - **Plugin lines hidden:** `p(10)`, `p.reply-via-email`, `p.ai-edits-link` → output is `[p(10)]` and `truncated === false`.
  - **Plugin lines don't count:** `p(145)`, `p.reply-via-email(20 words)` → `truncated === false`.
  - **No mutation:** after all of the above, `deepStrictEqual` the input against a `structuredClone` taken before the call.
  - **rebaseEntry:** a root with `a[href="../beats/x"]` and `img[src="./img.png"]`, entry slug `posts/foo`. For page slugs `index` and `page/2`, `new URL(href, "https://h/" + pageSlug).pathname === "/beats/x"`, and the `src` resolves to `/posts/img.png`. Absolute `https://…` URLs are unchanged, and the input is not mutated.

- [ ] **Step 2: Run them to see them fail**

Run: `npx tsx --test quartz/util/stream.test.ts`
Expected: the new tests fail because `truncateEntry` and `rebaseEntry` are not exported.

- [ ] **Step 3: Implement `truncateEntry` and `rebaseEntry`** as described above. Count words with `toString` from `hast-util-to-string` (already a dependency).

- [ ] **Step 4: Run the tests**

Run: `npx tsx --test quartz/util/stream.test.ts`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add quartz/util/stream.ts quartz/util/stream.test.ts
git commit -m "Add stream entry truncation and link rebasing"
```

### Task 3: Stream component and homepage embed

**Files:**
- Create: `quartz/components/Stream.tsx`
- Create: `quartz/components/styles/stream.scss`
- Modify: `quartz/components/index.ts` (export `Stream`)
- Modify: `quartz.config.ts:87-91`: the embeds become `{ stream: Component.Stream() }`. Drop `"recent-posts"`, and drop the `recentNotes` import if it becomes unused there.

**Interfaces:**
- Consumes: `streamEntries`, `streamPage`, `streamPageCount`, `streamPageNumber`, `streamPageSlug`, `truncateEntry` and `rebaseEntry` from Tasks 1–2.
- Produces: `Stream: QuartzComponentConstructor` (no options). The rendered page number comes from `streamPageNumber(fileData.slug!)`. If that is `undefined`, it renders nothing.

Rendering, reusing the markup and classes of `PageContentList` (`ul.content-list > li.content-list-item > article`) so `pageContentList.scss` applies. Import its CSS with `concatenateResources(PageContentList.css, style)`.
- **Posts** (slug starts with `posts/`): `<h2 class="stream-title"><a class="internal" href={permalink}>{title}</a></h2>`, then the existing `p.meta` date.
- **Beats:** only the existing `p.meta` date permalink.
- **Body:** `htmlToJsx(page.filePath!, rebaseEntry(truncateEntry(page.htmlAst).root, page.slug!, fileData.slug!))`.
- If `truncated`, add `<p class="read-more"><a class="internal" href={permalink}>read more →</a></p>`.
- Tags as in `PageContentList`.
- **Pager** after the list, `nav.stream-pager`: `← newer` links to `streamPageSlug(n-1)` when n>1, and `older →` links to `streamPageSlug(n+1)` when n<count. Use `resolveRelative(fileData.slug!, target)` for every href.

- [ ] **Step 1: Implement `Stream.tsx` and `stream.scss`, and wire the embed in `quartz.config.ts`.** Keep the styling minimal: a title margin, a muted `read-more`, and a pager with newer on the left and older on the right.

- [ ] **Step 2: Temporarily add the embed to `content/index.md`** (just the `<div data-embed="stream"></div>` line, kept until Task 6). Build.

Run: `npx tsc --noEmit && npx quartz build`
Expected: the build succeeds.

- [ ] **Step 3: Verify the output**

Run: `grep -c 'class="content-list-item"' public/index.html; grep -o 'read more →' public/index.html | wc -l; grep -c 'reply-via-email' public/index.html; grep -o 'href="[^"]*page/2[^"]*"' public/index.html`
Expected: 10; at least 1; 0; one `./page/2` link. Open `public/index.html` in a browser (`npx quartz build --serve`). The newest beat (Dec 6, tattoo) comes first, and "digital communities i found in the wild" ends at its `<!--more-->` if it's on page 1. Also check that `public/posts/the-beast.html` still contains `reply-via-email` (the no-mutation check).

- [ ] **Step 4: Commit** (this repo only; the content change is committed in Task 6)

```bash
git add quartz/components/Stream.tsx quartz/components/styles/stream.scss quartz/components/index.ts quartz.config.ts
git commit -m "Add Stream component and homepage embed"
```

### Task 4: StreamPages emitter for /page/2…N

**Files:**
- Create: `quartz/plugins/emitters/streamPages.tsx`
- Modify: `quartz/plugins/emitters/index.ts` (export `StreamPages`)
- Modify: `quartz.config.ts`: add `Plugin.StreamPages()` after `Plugin.TagPage()`

**Interfaces:**
- Consumes: `streamEntries`, `streamPageCount`, `streamPageSlug` (Task 1), `Stream` (Task 3), and `defaultStreamPageLayout` (Task 5). Until Task 5 lands, use `defaultListPageLayout` with `left: [], right: []`.
- Produces: `StreamPages: QuartzEmitterPlugin` (no options).

Model it on `tagPage.tsx`. For n in 2…`streamPageCount(streamEntries(cfg, allFiles).length)`, build `defaultProcessedContent({ slug: streamPageSlug(n), frontmatter: { title: \`Page ${n}\`, tags: [] } })` and render with `pageBody: Stream()` through `renderPage`. Then `write` with `ext: ".html"`. `partialEmit` simply re-emits all pages: any content change can shift every page. These pages are not in `ContentIndex`, so search, RSS and the sitemap leave them out automatically.

- [ ] **Step 1: Implement the emitter and register it.**

- [ ] **Step 2: Build**

Run: `npx tsc --noEmit && npx quartz build`
Expected: success.

- [ ] **Step 3: Verify**

Run: `ls public/page/; grep -c 'class="content-list-item"' public/page/2.html; grep -o '← newer\|older →' public/page/2.html; ls public/page/1.html 2>&1`
Expected: `2.html` up to `N.html`, where N = ceil(stream entries / 10); 10; both links on page 2; "No such file" for page 1. The last page has `← newer` only. Its `← newer` on page 2 points to the root. In the browser, follow `older →` from `/` all the way to the last page and back.

- [ ] **Step 4: Commit**

```bash
git add quartz/plugins/emitters/streamPages.tsx quartz/plugins/emitters/index.ts quartz.config.ts
git commit -m "Emit paged stream at /page/N"
```

### Task 5: Sidebar-free layout on stream pages

**Files:**
- Modify: `quartz.layout.ts`
- Modify: `quartz/styles/custom.scss`
- Modify: `quartz/plugins/emitters/streamPages.tsx` (switch to `defaultStreamPageLayout`)

**Interfaces:**
- Consumes: `isStreamPage` (Task 1).
- Produces: `export const defaultStreamPageLayout: PageLayout` in `quartz.layout.ts`.

Changes in `quartz.layout.ts`:
- Pull the existing title/search/dark-mode `Component.Flex({...})` into a `const topRow`.
- `sharedPageComponents.header = [Component.ConditionalRender({ component: topRow, condition: (p) => isStreamPage(p.fileData.slug!) })]`.
- Every `left` and `right` component in `defaultContentPageLayout` is wrapped in `ConditionalRender` with condition `!isStreamPage(...)`. Folder and tag layouts are unaffected, since their slugs are never stream pages.
- `defaultStreamPageLayout = { beforeBody: [Component.ArticleTitle()], left: [], right: [] }`. On `index`, `renderPage` already skips `beforeBody`, so "Page N" shows only on `/page/N`.

In `custom.scss`, for `body[data-slug="index"], body[data-slug^="page/"]`: make `#quartz-body` a single centered column at every breakpoint (no sidebar grid columns), with max-width equal to `$pageWidth`, and hide the empty `.sidebar` divs. Keep the `.hypertext-scene` banner on the homepage as it is.

- [ ] **Step 1: Make the layout and CSS changes, then build**

Run: `npx tsc --noEmit && npx quartz build`
Expected: success.

- [ ] **Step 2: Verify**

Run: `grep -c 'recent-notes' public/index.html public/page/2.html public/posts/the-beast.html; grep -c '<header>' public/index.html public/posts/the-beast.html`
Expected: recent notes 0, 0, ≥1; header 1, 0. In the browser at desktop, tablet (~900px) and mobile (~400px) widths, `/` and `/page/2` show one centered column with the top row above it. A post page still shows both sidebars, and search and dark mode work from the top row.

- [ ] **Step 3: Commit**

```bash
git add quartz.layout.ts quartz/styles/custom.scss quartz/plugins/emitters/streamPages.tsx
git commit -m "Hide sidebars and add top row on stream pages"
```

### Task 6: Homepage and links content (kasten repo)

**Files** (in `/home/ege/src/github.com/egegunes/kasten`, reached through the `content/` symlink):
- Modify: `hypersubject.net/index.md`
- Create: `hypersubject.net/links.md`

- [ ] **Step 1: Rewrite `index.md`** to the frontmatter plus the intro line and embed exactly as in the spec's "Content changes" section. Create `links.md` with frontmatter `title: Links` and the old `index.md` body from `### Blogroll` to the end, unchanged.

- [ ] **Step 2: Build and verify**

Run: `npx quartz build && grep -c 'Blogroll' public/index.html public/links.html`
Expected: 0 and 1. The intro line's `links` link resolves to `/links`.

- [ ] **Step 3: Hand back to the user.** The content repo is theirs, so don't commit there. Tell them the two files are ready for them to adjust the intro wording and commit.
