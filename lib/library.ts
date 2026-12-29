import type { Article, ArticleWithHighlights, Highlight, Library } from "@/lib/types"

export const EMPTY_LIBRARY: Library = { articles: [], highlightData: [] }

// Pocket marks favorites with one of these in the tags column
const FAVORITE_MARKERS = ["*", "***"]

export function splitTags(tagString: string): string[] {
  return tagString
    .split("|")
    .map((tag) => tag.trim())
    .filter(Boolean)
}

export function parseTagsAndFavorites(tagString: string): { tags: string[]; isFavorite: boolean } {
  const parts = splitTags(tagString)
  return {
    tags: parts.filter((tag) => !FAVORITE_MARKERS.includes(tag)),
    isFavorite: parts.some((tag) => FAVORITE_MARKERS.includes(tag)),
  }
}

/** Sets tags and favorite together, because the exported tags column holds both */
export function withTags(article: Article, tags: string[], isFavorite: boolean): Article {
  return { ...article, parsedTags: tags, isFavorite, tags: [...tags, ...(isFavorite ? ["*"] : [])].join("|") }
}

const hasOwnTitle = (article: Article) => article.title.trim() !== "" && article.title !== article.url

/** Adds highlights to a list, combining entries for the same URL and skipping repeated quotes */
export function combineHighlights(
  current: ArticleWithHighlights[],
  incoming: ArticleWithHighlights[],
): ArticleWithHighlights[] {
  const byUrl = new Map(current.map((item) => [item.url, item]))
  for (const item of incoming) {
    const existing = byUrl.get(item.url)
    if (!existing) {
      byUrl.set(item.url, item)
      continue
    }
    const quotes = new Set(existing.highlights.map((highlight) => highlight.quote))
    const added = item.highlights.filter((highlight) => !quotes.has(highlight.quote))
    if (added.length > 0) byUrl.set(item.url, { ...existing, highlights: [...existing.highlights, ...added] })
  }
  return Array.from(byUrl.values())
}

/** Creates an article for every highlighted URL that has none, so its highlights are visible */
export function addMissingArticles(library: Library): Library {
  const urls = new Set(library.articles.map((article) => article.url))
  const missing = library.highlightData
    .filter((item) => item.highlights.length > 0 && !urls.has(item.url))
    .map(
      (item): Article => ({
        title: item.title || item.url,
        url: item.url,
        time_added: item.highlights.reduce((min, { created_at }) => Math.min(min, created_at), Infinity),
        tags: "",
        status: "unread",
        isFavorite: false,
        parsedTags: [],
        fromHighlights: true,
      }),
    )
  return missing.length > 0 ? { ...library, articles: [...library.articles, ...missing] } : library
}

function mergeArticle(current: Article, incoming: Article): Article {
  // Placeholder details give way to real ones; otherwise the user's own changes win
  const useIncoming = current.fromHighlights && !incoming.fromHighlights
  const [base, other] = useIncoming ? [incoming, current] : [current, incoming]
  const newTags = other.parsedTags.filter((tag) => !base.parsedTags.includes(tag))
  const title = hasOwnTitle(base) ? base.title : hasOwnTitle(other) ? other.title : base.title
  if (newTags.length === 0 && title === base.title) return base
  return withTags({ ...base, title }, [...base.parsedTags, ...newTags], base.isFavorite)
}

/** Adds an import to the current library without losing anything already in it */
export function mergeLibraries(current: Library, incoming: Library): Library {
  const articles = [...current.articles]
  const positions = new Map<string, number>()
  articles.forEach((article, index) => {
    if (article.url && !positions.has(article.url)) positions.set(article.url, index)
  })
  for (const article of incoming.articles) {
    const position = positions.get(article.url)
    if (position === undefined) {
      if (article.url) positions.set(article.url, articles.length)
      articles.push(article)
    } else {
      articles.splice(position, 1, mergeArticle(articles.at(position)!, article))
    }
  }
  return addMissingArticles({ articles, highlightData: combineHighlights(current.highlightData, incoming.highlightData) })
}

export function indexHighlights(highlightData: ArticleWithHighlights[]): Map<string, Highlight[]> {
  return new Map(highlightData.map((item) => [item.url, item.highlights]))
}

/** Replaces the highlights of one article, dropping the entry once none are left */
export function setHighlights(library: Library, article: Article, highlights: Highlight[]): Library {
  const exists = library.highlightData.some((item) => item.url === article.url)
  const highlightData = exists
    ? library.highlightData.map((item) => (item.url === article.url ? { ...item, highlights } : item))
    : [...library.highlightData, { url: article.url, title: article.title || article.url, highlights }]
  return { ...library, highlightData: highlightData.filter((item) => item.highlights.length > 0) }
}

/** Removes one article. Its highlights go too, unless another article shares the URL. */
export function removeArticle(library: Library, article: Article): Library {
  const articles = library.articles.filter((item) => item !== article)
  if (articles.some((item) => item.url === article.url)) return { ...library, articles }
  return { articles, highlightData: library.highlightData.filter((item) => item.url !== article.url) }
}

/** Puts a removed article and its highlights back where they were */
export function restoreArticle(library: Library, article: Article, index: number, highlights: Highlight[]): Library {
  const articles = [...library.articles.slice(0, index), article, ...library.articles.slice(index)]
  const restored = { ...library, articles }
  const current = library.highlightData.find((item) => item.url === article.url)
  return highlights.length > 0 && !current ? setHighlights(restored, article, highlights) : restored
}
