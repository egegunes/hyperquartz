import { ComponentChildren } from "preact"
import { Components } from "hast-util-to-jsx-runtime"
import { htmlToJsx } from "../../util/jsx"
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "../types"
import { concatenateResources } from "../../util/resources"

interface Options {
  // components that can be placed in markdown with <div data-embed="name"></div>
  embeds: Record<string, QuartzComponent>
}

export default ((opts?: Partial<Options>) => {
  const embeds = opts?.embeds ?? {}

  const Content: QuartzComponent = (props: QuartzComponentProps) => {
    const { fileData, tree } = props
    const components: Components = {
      div: (divProps) => {
        const Embed = embeds[(divProps as Record<string, string>)["data-embed"]]
        return Embed ? <Embed {...props} /> : <div {...divProps} />
      },
    }
    const content = htmlToJsx(fileData.filePath!, tree, components) as ComponentChildren
    const classes: string[] = fileData.frontmatter?.cssclasses ?? []
    const classString = ["popover-hint", ...classes].join(" ")
    return <article class={classString}>{content}</article>
  }

  const embedded = Object.values(embeds)
  Content.css = concatenateResources(...embedded.map((c) => c.css))
  Content.beforeDOMLoaded = concatenateResources(...embedded.map((c) => c.beforeDOMLoaded))
  Content.afterDOMLoaded = concatenateResources(...embedded.map((c) => c.afterDOMLoaded))

  return Content
}) satisfies QuartzComponentConstructor
