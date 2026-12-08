import test, { describe } from "node:test"
import assert from "node:assert"
import { GlobalConfiguration } from "../cfg"
import { QuartzPluginData } from "../plugins/vfile"
import { FullSlug } from "./path"
import {
  isStreamEntry,
  streamEntries,
  streamPage,
  streamPageCount,
  streamPageNumber,
  streamPageSlug,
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

    assert(!isStreamEntry(file("posts/index")))
    assert(!isStreamEntry(file("beats/index")))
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
