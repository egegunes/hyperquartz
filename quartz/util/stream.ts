import { Element, Root, RootContent } from "hast"
import { toString } from "hast-util-to-string"
import { GlobalConfiguration } from "../cfg"
import { QuartzPluginData } from "../plugins/vfile"
import { byDateAndAlphabetical } from "../components/PageList"
import { FullSlug, normalizeHastElement, resolveRelative } from "./path"

export const STREAM_PAGE_SIZE = 10
export const READ_MORE_WORDS = 150

const HIDDEN_CLASSES = ["reply-via-email", "ai-edits-link"]

export function isStreamEntry(f: QuartzPluginData): boolean {
  const slug = f.slug ?? ""
  if (slug.startsWith("posts/")) {
    return slug !== "posts/index" && !slug.startsWith("posts/ai-edits/")
  }
  return ["beats", "links"].some(
    (folder) => slug.startsWith(`${folder}/`) && slug !== `${folder}/index`,
  )
}

export function isLinkEntry(f: QuartzPluginData): boolean {
  return (f.slug ?? "").startsWith("links/") && typeof f.frontmatter?.link === "string"
}

export function linkHost(url: string): string | undefined {
  try {
    return new URL(url).host.replace(/^www\./, "")
  } catch {
    return undefined
  }
}

export function streamEntries(
  cfg: GlobalConfiguration,
  allFiles: QuartzPluginData[],
): QuartzPluginData[] {
  return allFiles.filter(isStreamEntry).sort(byDateAndAlphabetical(cfg))
}

export function streamPageCount(total: number): number {
  return Math.max(1, Math.ceil(total / STREAM_PAGE_SIZE))
}

export function streamPageSlug(n: number): FullSlug {
  return (n === 1 ? "index" : `page/${n}`) as FullSlug
}

export function streamPageNumber(slug: FullSlug): number | undefined {
  if (slug === "index") return 1
  const match = slug.match(/^page\/(\d+)$/)
  if (!match) return undefined
  const n = Number(match[1])
  return n >= 2 ? n : undefined
}

export function isStreamPage(slug: FullSlug): boolean {
  return streamPageNumber(slug) !== undefined
}

export function streamPage(entries: QuartzPluginData[], n: number): QuartzPluginData[] {
  const start = (n - 1) * STREAM_PAGE_SIZE
  return entries.slice(start, start + STREAM_PAGE_SIZE)
}

function isHidden(node: RootContent): boolean {
  if (node.type !== "element") return false
  const classes = node.properties?.className
  return Array.isArray(classes) && classes.some((c) => HIDDEN_CLASSES.includes(String(c)))
}

function isMoreMarker(node: RootContent): boolean {
  return node.type === "comment" && node.value.trim() === "more"
}

function isFootnotes(node: RootContent): boolean {
  return node.type === "element" && node.properties?.dataFootnotes !== undefined
}

function isVisible(node: RootContent): boolean {
  if (isFootnotes(node)) return false
  return node.type === "element" || (node.type === "text" && node.value.trim() !== "")
}

function wordCount(node: RootContent): number {
  return toString(node)
    .split(/\s+/)
    .filter((w) => w !== "").length
}

export function truncateEntry(
  root: Root,
  limit = READ_MORE_WORDS,
): { root: Root; truncated: boolean } {
  const children = root.children.filter((node) => !isHidden(node))

  let cut = children.findIndex(isMoreMarker)
  if (cut === -1) {
    let words = 0
    cut = children.findIndex((node) => (words += wordCount(node)) >= limit)
    cut = cut === -1 ? children.length : cut + 1
  }

  return {
    root: { ...root, children: children.slice(0, cut) },
    truncated: children.slice(cut).some((node) => !isMoreMarker(node) && isVisible(node)),
  }
}

// in-page anchors (footnotes, headings) point into the entry's own page
function rebaseAnchors(el: Element, permalink: string) {
  const href = el.properties?.href
  if (typeof href === "string" && href.startsWith("#")) {
    el.properties.href = permalink + href
  }
  for (const child of el.children) {
    if (child.type === "element") rebaseAnchors(child, permalink)
  }
}

export function rebaseEntry(root: Root, entrySlug: FullSlug, pageSlug: FullSlug): Root {
  const permalink = resolveRelative(pageSlug, entrySlug)
  return {
    ...root,
    children: root.children.map((node) => {
      if (node.type !== "element") return node
      const el = normalizeHastElement(node as Element, pageSlug, entrySlug)
      rebaseAnchors(el, permalink)
      return el
    }),
  }
}
