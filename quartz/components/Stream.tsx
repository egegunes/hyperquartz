import { FullSlug, resolveRelative } from "../util/path"
import { Date, getDate } from "./Date"
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { PageContentList } from "./PageContentList"
import { htmlToJsx } from "../util/jsx"
import { concatenateResources } from "../util/resources"
import {
  isLinkEntry,
  linkHost,
  rebaseEntry,
  streamEntries,
  streamPage,
  streamPageCount,
  streamPageNumber,
  streamPageSlug,
  truncateEntry,
} from "../util/stream"
import style from "./styles/stream.scss"

export default (() => {
  const Stream: QuartzComponent = ({ cfg, fileData, allFiles }: QuartzComponentProps) => {
    const slug = fileData.slug!
    const n = streamPageNumber(slug)
    if (n === undefined) {
      return null
    }

    const entries = streamEntries(cfg, allFiles)
    const count = streamPageCount(entries.length)
    const href = (target: FullSlug) => resolveRelative(slug, target)

    return (
      <div class="stream">
        <ul class="content-list">
          {streamPage(entries, n).map((page) => {
            const permalink = href(page.slug!)
            const isPost = page.slug!.startsWith("posts/")
            const link = isLinkEntry(page) ? page.frontmatter!.link! : undefined
            const tags = page.frontmatter?.tags ?? []
            const date = page.dates && page.frontmatter?.created && getDate(cfg, page)
            const { root, truncated } = page.htmlAst
              ? truncateEntry(page.htmlAst)
              : { root: undefined, truncated: false }

            return (
              <li class="content-list-item">
                <article>
                  {isPost && (
                    <h2 class="stream-title">
                      <a class="internal" href={permalink}>
                        {page.frontmatter?.title}
                      </a>
                    </h2>
                  )}
                  {link && (
                    <h2 class="stream-title">
                      <a class="external" href={link}>
                        {page.frontmatter?.title}
                      </a>
                      {linkHost(link) && <span class="link-host">{linkHost(link)}</span>}
                    </h2>
                  )}
                  <div class="stream-meta">
                    <p class="meta">
                      {date &&
                        (isPost ? (
                          <Date date={date} locale={cfg.locale} />
                        ) : (
                          <a href={permalink} class="internal permalink">
                            <Date date={date} locale={cfg.locale} />
                          </a>
                        ))}
                    </p>
                    {tags.length > 0 && (
                      <ul class="tags">
                        {tags.map((tag) => (
                          <li>
                            <a class="internal tag-link" href={href(`tags/${tag}` as FullSlug)}>
                              {tag}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div class="content-list-body">
                    {root
                      ? htmlToJsx(page.filePath!, rebaseEntry(root, page.slug!, slug))
                      : page.description && <p>{page.description}</p>}
                  </div>
                  {truncated && (
                    <p class="read-more">
                      <a class="internal" href={permalink}>
                        read more →
                      </a>
                    </p>
                  )}
                </article>
              </li>
            )
          })}
        </ul>
        {count > 1 && (
          <nav class="stream-pager">
            {n > 1 ? (
              <a class="internal newer" data-no-popover="true" href={href(streamPageSlug(n - 1))}>
                ← newer
              </a>
            ) : (
              <span />
            )}
            {n < count && (
              <a class="internal older" data-no-popover="true" href={href(streamPageSlug(n + 1))}>
                older →
              </a>
            )}
          </nav>
        )}
      </div>
    )
  }

  Stream.css = concatenateResources(PageContentList.css, style)
  return Stream
}) satisfies QuartzComponentConstructor
