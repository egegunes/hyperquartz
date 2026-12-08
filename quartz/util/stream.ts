import { GlobalConfiguration } from "../cfg"
import { QuartzPluginData } from "../plugins/vfile"
import { byDateAndAlphabetical } from "../components/PageList"
import { FullSlug } from "./path"

export const STREAM_PAGE_SIZE = 10

export function isStreamEntry(f: QuartzPluginData): boolean {
  const slug = f.slug ?? ""
  if (slug.startsWith("posts/")) {
    return slug !== "posts/index" && !slug.startsWith("posts/ai-edits/")
  }
  return slug.startsWith("beats/") && slug !== "beats/index"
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
