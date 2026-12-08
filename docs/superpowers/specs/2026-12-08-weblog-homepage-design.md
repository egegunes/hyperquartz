# Weblog homepage

## Intent

Visitors to hypersubject.net should start reading the writing straight away. Today
the homepage is a landing page: an intro, links, a "Recent Posts" list, then the
blogroll, badges, webring and 88x31 buttons. It becomes a weblog. Posts and beats
appear together in one stream, newest first, with each entry's text on the page.
Long entries are cut and end in a "read more" link.

## Goals

- The homepage opens with a one-line intro, then the stream.
- The stream holds posts and beats together, sorted newest first.
- Each entry is shown inline. A long entry is cut and ends in "read more →",
  which links to the entry's own page.
- The stream is paged: `/` is page 1, followed by `/page/2`, `/page/3` and so on,
  with "← newer · older →" navigation.
- The homepage has no sidebars.

## Non-goals

- No changes to post or beat pages. They keep their left sidebar (Recent Posts)
  and right sidebar (TOC, backlinks).
- No changes to the RSS feed, the `/posts` and `/beats` folder pages, or tag pages.
- No client-side "load more" or infinite scroll.

## Anti-goals

- A cut that lands mid-sentence or inside a figure or image.
- Page 1 looking different from `/page/N`. Both must render the stream identically.
- Anything that makes writing in Obsidian more laborious. The marker is optional.

## Constraints

- Quartz v4 fork. Content lives in a separate repo (`kasten/hypersubject.net`),
  symlinked as `content/`. Content edits (`index.md`, the new `links.md`) are
  commits in that repo, not this one.
- Posts: `content/posts/*.md`, `note-type: blog`, have a `title` (~85 files).
  Beats: `content/beats/*.md`, `note-type: beat`, no title, often contain
  `<figure><img>` mid-text.
- Excluded from the stream: `posts/index`, `beats/index`, `posts/ai-edits/**`,
  `comments/**`, and every other top-level page. Drafts are already removed by
  `RemoveDrafts`.
- Entry length: median ~370 words, max ~1,900.

## Approaches

1. **Homepage embed, plus an emitter for later pages (chosen).** `index.md` holds
   the intro and `<div data-embed="stream"></div>`. The embed renders page 1. A
   new emitter renders `/page/N` with the same component. Sidebars are hidden on
   the homepage via `ConditionalRender`. Chosen because it builds on the
   existing `data-embed` mechanism (commit 8b5f79c0) and keeps the homepage's
   prose and layout editable in Obsidian. Cost: two render paths for one stream,
   which must stay visually identical.
2. **One emitter owns every stream page, including `index.html`.** One code path,
   but the homepage stops being a normal content page. `contentPage` must skip
   `index`, and webmentions, Head metadata and similar must be wired back in by
   hand. Rejected: it touches more of Quartz.
3. **Client-side "load more".** Rejected: it needs JS and an index carrying the
   full HTML of every entry. It doesn't fit a static, text-first site.

## Design

### Stream membership and order

One shared function selects stream entries from `allFiles`: slugs under
`posts/` or `beats/`, minus the exclusions above. It sorts them with the
existing `byDateAndAlphabetical(cfg)`. Page 1 and `/page/N` both use it.

### Page size

**10 entries per page** (my call: beats carry images, and the user said 10–15).
Make it a single option on the component and the emitter.

### Entry rendering

Extend or wrap `PageContentList` (it already renders full `htmlAst` and the date
permalink, and has `pageContentList.scss`):

- **Posts** show their title as a link to the post, then the date.
- **Beats** show only the date as the permalink, as `/beats` does today.
  Distinguish by slug prefix (`posts/` vs `beats/`).
- Tags stay as `PageContentList` renders them.
- The `/beats` folder view (`folder-view: full`) must keep working. Truncation
  applies to the stream only, unless the builder finds it harmless and nicer to
  share.

### Truncation ("read more")

Operate on each entry's `htmlAst` (hast), top-level children only.

First, remove the elements that the `EmailReply` (`.reply-via-email`) and
`AIEditsLink` (`.ai-edits-link`) transformers append. Both are hidden in the
stream (user's decision) and stay on the post's own page. Removing them first
keeps them out of the word count.

1. **Marker:** the author writes `<!-- more -->` on its own line. Because
   `rehype-raw` is in the pipeline (`ofm.ts`), it should arrive as a hast
   `comment` node. Match `more` ignoring whitespace: at least one post
   ("digital communities i found in the wild") already uses `<!--more-->`. If the marker is present, keep the top-level children before it and
   drop the rest.
2. **Fallback:** without a marker, walk the top-level children and accumulate
   the word count of their text. Stop after the first child that brings the
   total to ≥150 words. Images and figures count as zero words but are kept if
   they come before the cut.
3. If nothing was dropped, render the entry in full with no "read more".
4. If something was dropped, append "read more →" linking to the entry.

Cutting only between top-level blocks guarantees no mid-sentence or
mid-figure cuts. A single paragraph over 150 words is shown whole.

Footnotes: a truncated entry should not render the footnotes section, since
its refs may point past the cut. Full entries render as they do today.

### Pagination

- Page 1 is the homepage embed. It shows entries 1–10 and, if more exist, an
  "older →" link to `/page/2`.
- New emitter (`StreamPages`, alongside `folderPage.tsx` / `tagPage.tsx`)
  generates `/page/2 … /page/N`. Each shows its 10 entries and
  "← newer · older →". On `/page/2`, "newer" points to `/`. On the last page
  there is no "older".
- `/page/N` uses a layout with no left or right sidebars, but keeps the same top
  row as the homepage (below). Title: "Page N".
- `/page/N` pages need not appear in search, the graph, the sitemap or RSS.

### Homepage layout

- The left sidebar (title, search, dark-mode toggle, Recent Posts) and the right
  sidebar (TOC, backlinks) do not render on the `index` slug. Use
  `ConditionalRender` in `quartz.layout.ts`.
- The site title, search and dark-mode toggle appear as one row at the top of
  the homepage and `/page/N`. That needs a header or beforeBody component that
  renders only on those pages. Placement is left to the builder.
- The homepage's `ArticleTitle` is hidden: the top row already carries the site
  name.
- Below the top row is the content of `index.md`: the one-line intro and the
  embed.
- The `recent-posts` embed in `quartz.config.ts` becomes unused. Remove it.
- Webmentions and the footer stay as they are.

### Content changes (kasten repo)

`content/index.md` becomes:

```markdown
---
title: hypersubject.net
date: 2026-08-14
---
Hi, I'm ege. [[./about|about]] · [[./now|now]] · [[./contact|contact]] · [[./links|links]] · [RSS](/index.xml)

<div data-embed="stream"></div>
```

The exact wording of the intro line is the user's to adjust.

New `content/links.md` receives everything below the old recent-posts embed,
unchanged: Blogroll, Link me!, Webrings and 88x31 buttons.

### Relative links inside entries (builder's call, from review)

Each entry's `htmlAst` has links and image `src`s resolved relative to the
entry's own slug. They work on `/page/N` by accident of depth but break on `/`.
Rewrite them relative to the page that renders the stream, so page 1 and
`/page/N` behave the same.

## Left to the builder

- Whether to extend `PageContentList` with options or write a `Stream` component
  that uses it.
- Exact styling of the title, the "read more" link and the pager. Match the
  existing `pageContentList.scss` look.
- How the top row is placed and hidden elsewhere.
- Duplicate element IDs (heading anchors, footnote IDs) when several full
  entries share a page: fix only if something visibly breaks.
