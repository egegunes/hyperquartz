import { PageLayout, SharedLayout } from "./quartz/cfg"
import * as Component from "./quartz/components"
import { SimpleSlug } from "./quartz/util/path"
import { isStreamPage } from "./quartz/util/stream"
import { QuartzComponent, QuartzComponentProps } from "./quartz/components/types"

export const recentNotes = [
  Component.RecentNotes({
    title: "Recent Posts",
    limit: 5,
    filter: (f) =>
      f.slug!.startsWith("posts/") &&
      f.slug! !== "posts/index" &&
      !f.slug!.startsWith("posts/ai-edits/"),
    linkToMore: "posts/" as SimpleSlug,
  }),
]

const onStreamPage = (props: QuartzComponentProps) => isStreamPage(props.fileData.slug!)
const onlyOnStreamPages = (component: QuartzComponent) =>
  Component.ConditionalRender({ component, condition: onStreamPage })
const exceptOnStreamPages = (component: QuartzComponent) =>
  Component.ConditionalRender({ component, condition: (props) => !onStreamPage(props) })

const topRow = Component.Flex({
  gap: "0.5rem",
  components: [
    { Component: Component.PageTitle(), grow: true },
    { Component: Component.Search() },
    { Component: Component.Darkmode() },
  ],
})

// components shared across all pages
export const sharedPageComponents: SharedLayout = {
  head: Component.Head(),
  header: [onlyOnStreamPages(topRow)],
  afterBody: [Component.Webmentions()],
  footer: Component.Footer({
    links: {
      RSS: "/index.xml",
    },
  }),
}

const left = [topRow, ...recentNotes.map((c) => Component.DesktopOnly(c))].map(exceptOnStreamPages)

// components for pages that display a single page (e.g. a single note)
export const defaultContentPageLayout: PageLayout = {
  beforeBody: [Component.ArticleTitle(), Component.ContentMeta(), Component.TagList()],
  left,
  right: [Component.DesktopOnly(Component.TableOfContents()), Component.Backlinks()].map(
    exceptOnStreamPages,
  ),
}

// components for pages that display lists of pages  (e.g. tags or folders)
export const defaultListPageLayout: PageLayout = {
  beforeBody: [Component.ArticleTitle(), Component.ContentMeta()],
  left,
  right: [],
}

// the paged stream at /page/N; the homepage gets the same look from the content layout
export const defaultStreamPageLayout: PageLayout = {
  beforeBody: [Component.ArticleTitle()],
  left: [],
  right: [],
}
