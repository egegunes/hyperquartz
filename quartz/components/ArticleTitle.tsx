import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { classNames } from "../util/lang"
import { isLinkEntry, linkHost } from "../util/stream"

const ArticleTitle: QuartzComponent = ({ fileData, displayClass }: QuartzComponentProps) => {
  const title = fileData.frontmatter?.title
  if (title && isLinkEntry(fileData)) {
    const link = fileData.frontmatter!.link!
    const host = linkHost(link)
    return (
      <h1 class={classNames(displayClass, "article-title")}>
        <a class="external" href={link}>
          {title}
        </a>
        {host && <span class="link-host">{host}</span>}
      </h1>
    )
  } else if (title) {
    return <h1 class={classNames(displayClass, "article-title")}>{title}</h1>
  } else {
    return null
  }
}

ArticleTitle.css = `
.article-title {
  margin: 2rem 0 0 0;
}

.link-host {
  margin-left: 0.5em;
  font-size: 0.6em;
  font-weight: normal;
  color: var(--gray);
}
`

export default (() => ArticleTitle) satisfies QuartzComponentConstructor
