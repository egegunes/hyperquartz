import { QuartzEmitterPlugin } from "../types"
import { QuartzComponentProps } from "../../components/types"
import HeaderConstructor from "../../components/Header"
import BodyConstructor from "../../components/Body"
import { pageResources, renderPage } from "../../components/renderPage"
import { QuartzPluginData, defaultProcessedContent } from "../vfile"
import { FullPageLayout } from "../../cfg"
import { pathToRoot } from "../../util/path"
import { defaultListPageLayout, sharedPageComponents } from "../../../quartz.layout"
import { Stream } from "../../components"
import { write } from "./helpers"
import { BuildCtx } from "../../util/ctx"
import { StaticResources } from "../../util/resources"
import { streamEntries, streamPageCount, streamPageSlug } from "../../util/stream"

async function processStreamPage(
  ctx: BuildCtx,
  n: number,
  allFiles: QuartzPluginData[],
  opts: FullPageLayout,
  resources: StaticResources,
) {
  const slug = streamPageSlug(n)
  const [tree, file] = defaultProcessedContent({
    slug,
    frontmatter: { title: `Page ${n}`, tags: [] },
  })
  const cfg = ctx.cfg.configuration
  const externalResources = pageResources(pathToRoot(slug), resources)
  const componentData: QuartzComponentProps = {
    ctx,
    fileData: file.data,
    externalResources,
    cfg,
    children: [],
    tree,
    allFiles,
  }

  const content = renderPage(cfg, slug, componentData, opts, externalResources)
  return write({ ctx, content, slug, ext: ".html" })
}

export const StreamPages: QuartzEmitterPlugin = () => {
  const opts: FullPageLayout = {
    ...sharedPageComponents,
    ...defaultListPageLayout,
    left: [],
    right: [],
    pageBody: Stream(),
  }

  const { head: Head, header, beforeBody, pageBody, afterBody, left, right, footer: Footer } = opts
  const Header = HeaderConstructor()
  const Body = BodyConstructor()

  async function* emitAll(ctx: BuildCtx, allFiles: QuartzPluginData[], resources: StaticResources) {
    const count = streamPageCount(streamEntries(ctx.cfg.configuration, allFiles).length)
    for (let n = 2; n <= count; n++) {
      yield processStreamPage(ctx, n, allFiles, opts, resources)
    }
  }

  return {
    name: "StreamPages",
    getQuartzComponents() {
      return [
        Head,
        Header,
        Body,
        ...header,
        ...beforeBody,
        pageBody,
        ...afterBody,
        ...left,
        ...right,
        Footer,
      ]
    },
    async *emit(ctx, content, resources) {
      yield* emitAll(
        ctx,
        content.map((c) => c[1].data),
        resources,
      )
    },
    async *partialEmit(ctx, content, resources) {
      yield* emitAll(
        ctx,
        content.map((c) => c[1].data),
        resources,
      )
    },
  }
}
