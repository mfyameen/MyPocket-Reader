import { useDeferredValue, useMemo } from "react"
import type { Article, Highlight } from "@/lib/types"

export type SortBy = "default" | "newest" | "oldest" | "title-asc" | "title-desc"

export interface Filters {
  search: string
  tags: string[]
  favorites: boolean
  highlights: boolean
  status: "all" | "read" | "unread"
  sortBy: SortBy
}

export const NO_FILTERS: Filters = {
  search: "",
  tags: [],
  favorites: false,
  highlights: false,
  status: "all",
  sortBy: "default",
}

const titleCollator = new Intl.Collator()

const comparators: Record<Exclude<SortBy, "default">, (a: Article, b: Article) => number> = {
  newest: (a, b) => b.time_added - a.time_added,
  oldest: (a, b) => a.time_added - b.time_added,
  "title-asc": (a, b) => titleCollator.compare(a.title, b.title),
  "title-desc": (a, b) => titleCollator.compare(b.title, a.title),
}

/** Filters and sorts the library. Search is deferred so typing stays smooth in large libraries. */
export function useFilteredArticles(articles: Article[], highlightsByUrl: Map<string, Highlight[]>, filters: Filters) {
  const search = useDeferredValue(filters.search.toLowerCase())
  const { tags, favorites, highlights, status, sortBy } = filters

  // Lowercase text of each article, built once per library change instead of on every search
  const searchable = useMemo(
    () =>
      articles.map((article) => ({
        article,
        text: [article.title, article.url, ...(highlightsByUrl.get(article.url) ?? []).map(({ quote }) => quote)]
          .join("\n")
          .toLowerCase(),
      })),
    [articles, highlightsByUrl],
  )

  const matching = useMemo(
    () =>
      searchable
        .filter(
          ({ article, text }) =>
            (!search || text.includes(search)) &&
            (!favorites || article.isFavorite) &&
            (!highlights || highlightsByUrl.has(article.url)) &&
            (status === "all" || article.status === status) &&
            tags.every((tag) => article.parsedTags.includes(tag)),
        )
        .map(({ article }) => article),
    [searchable, highlightsByUrl, search, favorites, highlights, status, tags],
  )

  const filteredArticles = useMemo(
    () => (sortBy === "default" ? matching : [...matching].sort(comparators[sortBy as keyof typeof comparators])),
    [matching, sortBy],
  )

  // Tags found in the current results, so combining any of them still matches something
  const availableTags = useMemo(() => new Set(matching.flatMap((article) => article.parsedTags)), [matching])

  return { filteredArticles, availableTags, search }
}
