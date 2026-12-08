import test, { describe } from "node:test"
import assert from "node:assert"
import { Root, RootContent } from "hast"
import { GlobalConfiguration } from "../cfg"
import { QuartzPluginData } from "../plugins/vfile"
import { FullSlug } from "./path"
import {
  isLinkEntry,
  isStreamEntry,
  linkHost,
  rebaseEntry,
  streamEntries,
  streamPage,
  streamPageCount,
  streamPageNumber,
  streamPageSlug,
  truncateEntry,
} from "./stream"

const cfg = { defaultDateType: "created" } as GlobalConfiguration

function file(slug: string, date?: string): QuartzPluginData {
  const d = date ? new Date(date) : undefined
  return {
    slug: slug as FullSlug,
    frontmatter: { title: slug },
    dates: d ? { created: d, modified: d, published: d } : undefined,
  } as QuartzPluginData
}

describe("stream selection", () => {
  test("isStreamEntry", () => {
    assert(isStreamEntry(file("posts/the-beast")))
    assert(isStreamEntry(file("beats/1796562399")))
    assert(isStreamEntry(file("links/2026-12-06-mark")))

    assert(!isStreamEntry(file("posts/index")))
    assert(!isStreamEntry(file("beats/index")))
    assert(!isStreamEntry(file("links/index")))
    assert(!isStreamEntry(file("posts/ai-edits/foo")))
    assert(!isStreamEntry(file("comments/x")))
    assert(!isStreamEntry(file("about")))
    assert(!isStreamEntry(file("index")))
  })

  test("streamEntries filters and sorts newest first", () => {
    const post = file("posts/the-beast", "2026-07-12")
    const beat = file("beats/1796562399", "2026-12-06")
    const about = file("about", "2026-12-07")
    assert.deepStrictEqual(streamEntries(cfg, [post, about, beat]), [beat, post])
  })
})

describe("link entries", () => {
  test("isLinkEntry needs a links/ slug and a link", () => {
    const link = file("links/mark")
    link.frontmatter!.link = "https://www.thinkwithmark.com/"
    assert(isLinkEntry(link))
    assert(!isLinkEntry(file("links/mark")))

    const beat = file("beats/1796562399")
    beat.frontmatter!.link = "https://example.com"
    assert(!isLinkEntry(beat))
  })

  test("linkHost drops www. and tolerates bad urls", () => {
    assert.strictEqual(linkHost("https://www.thinkwithmark.com/"), "thinkwithmark.com")
    assert.strictEqual(linkHost("https://anildash.com/2012/12/13/x/"), "anildash.com")
    assert.strictEqual(linkHost("not a url"), undefined)
  })
})

describe("stream paging", () => {
  test("streamPageCount", () => {
    assert.strictEqual(streamPageCount(0), 1)
    assert.strictEqual(streamPageCount(10), 1)
    assert.strictEqual(streamPageCount(11), 2)
    assert.strictEqual(streamPageCount(20), 2)
  })

  test("streamPageSlug and streamPageNumber round-trip", () => {
    assert.strictEqual(streamPageSlug(1), "index")
    assert.strictEqual(streamPageSlug(2), "page/2")
    for (const n of [1, 2, 13]) {
      assert.strictEqual(streamPageNumber(streamPageSlug(n)), n)
    }
  })

  test("streamPageNumber rejects non-stream slugs", () => {
    for (const slug of ["page/1", "page/x", "posts/index", "page/2/foo"]) {
      assert.strictEqual(streamPageNumber(slug as FullSlug), undefined)
    }
  })

  test("streamPage slices pages of 10", () => {
    const entries = Array.from({ length: 23 }, (_, i) => file(`posts/p${i}`))
    assert.strictEqual(streamPage(entries, 1).length, 10)
    assert.strictEqual(streamPage(entries, 3).length, 3)
    assert.strictEqual(streamPage(entries, 3)[0], entries[20])
    assert.strictEqual(streamPage(entries, 4).length, 0)
  })
})

const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(" ")
const p = (n: number, className?: string[]): RootContent => ({
  type: "element",
  tagName: "p",
  properties: className ? { className } : {},
  children: [{ type: "text", value: words(n) }],
})
const figure = (): RootContent => ({
  type: "element",
  tagName: "figure",
  properties: {},
  children: [{ type: "element", tagName: "img", properties: { src: "x.jpg" }, children: [] }],
})
const comment = (value: string): RootContent => ({ type: "comment", value })
const root = (...children: RootContent[]): Root => ({ type: "root", children })

function truncateUnchanged(input: Root) {
  const before = structuredClone(input)
  const result = truncateEntry(input)
  assert.deepStrictEqual(input, before)
  return result
}

describe("truncateEntry", () => {
  test("short entry is kept whole", () => {
    const { root: out, truncated } = truncateUnchanged(root(p(40), p(40), p(40)))
    assert.strictEqual(out.children.length, 3)
    assert.strictEqual(truncated, false)
  })

  test("long entry is cut after the block that reaches the limit", () => {
    const input = root(p(100), p(100), p(100))
    const { root: out, truncated } = truncateUnchanged(input)
    assert.deepStrictEqual(out.children, input.children.slice(0, 2))
    assert.strictEqual(truncated, true)
  })

  test("one huge paragraph is shown whole", () => {
    const input = root(p(400), p(10))
    const { root: out, truncated } = truncateUnchanged(input)
    assert.deepStrictEqual(out.children, input.children.slice(0, 1))
    assert.strictEqual(truncated, true)
  })

  test("figures count zero words", () => {
    const input = root(p(100), figure(), p(40), p(40), p(40))
    const { root: out, truncated } = truncateUnchanged(input)
    assert.deepStrictEqual(out.children, input.children.slice(0, 4))
    assert.strictEqual(truncated, true)
  })

  test("marker wins past the limit", () => {
    for (const value of [" more ", "more"]) {
      const input = root(p(300), comment(value), p(10))
      const { root: out, truncated } = truncateUnchanged(input)
      assert.deepStrictEqual(out.children, input.children.slice(0, 1))
      assert.strictEqual(truncated, true)
    }
  })

  test("marker at the end does not truncate", () => {
    const input = root(p(10), comment("more"), { type: "text", value: "\n" })
    const { root: out, truncated } = truncateUnchanged(input)
    assert.deepStrictEqual(out.children, input.children.slice(0, 1))
    assert.strictEqual(truncated, false)
  })

  test("plugin lines are hidden", () => {
    const input = root(p(10), p(3, ["reply-via-email"]), p(3, ["ai-edits-link"]))
    const { root: out, truncated } = truncateUnchanged(input)
    assert.deepStrictEqual(out.children, input.children.slice(0, 1))
    assert.strictEqual(truncated, false)
  })

  test("dropping only the footnotes section is not a truncation", () => {
    const footnotes: RootContent = {
      type: "element",
      tagName: "section",
      properties: { dataFootnotes: true, className: ["footnotes"] },
      children: [{ type: "text", value: words(30) }],
    }
    const input = root(p(150), footnotes)
    const { root: out, truncated } = truncateUnchanged(input)
    assert.deepStrictEqual(out.children, input.children.slice(0, 1))
    assert.strictEqual(truncated, false)
  })

  test("plugin lines do not count toward the limit", () => {
    const { truncated } = truncateUnchanged(root(p(145), p(20, ["reply-via-email"])))
    assert.strictEqual(truncated, false)
  })
})

describe("rebaseEntry", () => {
  const input = (): Root => ({
    type: "root",
    children: [
      {
        type: "element",
        tagName: "p",
        properties: {},
        children: [
          { type: "element", tagName: "a", properties: { href: "../beats/x" }, children: [] },
          { type: "element", tagName: "img", properties: { src: "./img.png" }, children: [] },
          {
            type: "element",
            tagName: "a",
            properties: { href: "#user-content-fn-1" },
            children: [],
          },
          {
            type: "element",
            tagName: "a",
            properties: { href: "https://example.com/a" },
            children: [],
          },
        ],
      },
    ],
  })

  for (const pageSlug of ["index", "page/2"]) {
    test(`links resolve from ${pageSlug}`, () => {
      const original = input()
      const before = structuredClone(original)
      const out = rebaseEntry(original, "posts/foo" as FullSlug, pageSlug as FullSlug)
      assert.deepStrictEqual(original, before)

      const [a, img, fn, ext] = (out.children[0] as any).children
      const base = "https://h/" + pageSlug
      assert.strictEqual(new URL(a.properties.href, base).pathname, "/beats/x")
      assert.strictEqual(new URL(img.properties.src, base).pathname, "/posts/img.png")
      assert.strictEqual(ext.properties.href, "https://example.com/a")
      const fnUrl = new URL(fn.properties.href, base)
      assert.strictEqual(fnUrl.pathname + fnUrl.hash, "/posts/foo#user-content-fn-1")
    })
  }
})
