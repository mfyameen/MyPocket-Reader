export interface Article {
  title: string
  url: string
  time_added: number
  tags: string
  status: string
  isFavorite: boolean
  parsedTags: string[]
  /** Created because a highlight had no matching article, so its details are placeholders */
  fromHighlights?: boolean
}

export interface Highlight {
  quote: string
  created_at: number
}

export interface ArticleWithHighlights {
  url: string
  title: string
  highlights: Highlight[]
}

export interface Library {
  articles: Article[]
  highlightData: ArticleWithHighlights[]
}
