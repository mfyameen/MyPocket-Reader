import DOMPurify from "dompurify"

export interface Highlight {
  quote: string
  created_at: number
}

export interface ArticleWithHighlights {
  url: string
  title: string
  highlights: Highlight[]
}

// SECURITY: HTML sanitization functions to prevent XSS attacks
export function sanitizeString(input: string): string {
  if (!input || typeof input !== 'string') return ''

  // Sanitize with very strict settings - allow no HTML tags
  const clean = DOMPurify.sanitize(input, {
    ALLOWED_TAGS: [], // No HTML tags allowed
    ALLOWED_ATTR: [], // No attributes allowed
    KEEP_CONTENT: true, // Keep text content
    ALLOW_DATA_ATTR: false,
    ALLOW_UNKNOWN_PROTOCOLS: false,
    ALLOWED_URI_REGEXP: /^https?:\/\//i, // Only HTTP/HTTPS URLs
  })

  // Log sanitization if content was modified (potential XSS attempt)
  if (clean !== input) {
    console.warn('🔒 SECURITY: Content sanitized, potential XSS attempt blocked:', {
      original: input.substring(0, 100) + '...',
      sanitized: clean.substring(0, 100) + '...',
      timestamp: new Date().toISOString()
    })
  }

  return clean
}

export function sanitizeUrl(input: string): string {
  if (!input || typeof input !== 'string') return ''

  // Basic URL validation and sanitization
  try {
    // Remove any potential script: or data: URLs and other dangerous protocols
    const clean = DOMPurify.sanitize(input, {
      ALLOWED_TAGS: [],
      ALLOWED_ATTR: [],
      KEEP_CONTENT: true,
      ALLOWED_URI_REGEXP: /^https?:\/\//i, // Only HTTP/HTTPS
    })

    // Additional validation - must start with http:// or https://
    if (!clean.match(/^https?:\/\//i)) {
      console.warn('🔒 SECURITY: Invalid URL protocol blocked:', input)
      return '' // Return empty string for invalid URLs
    }

    return clean
  } catch (error) {
    console.warn('🔒 SECURITY: URL sanitization failed:', input, error)
    return ''
  }
}

export function sanitizeHighlight(input: string): string {
  if (!input || typeof input !== 'string') return ''

  // Sanitize highlight quotes - allow no HTML but preserve formatting
  const clean = DOMPurify.sanitize(input, {
    ALLOWED_TAGS: [], // No HTML tags in highlights
    ALLOWED_ATTR: [],
    KEEP_CONTENT: true,
    ALLOW_DATA_ATTR: false,
    ALLOW_UNKNOWN_PROTOCOLS: false,
  })

  if (clean !== input) {
    console.warn('🔒 SECURITY: Highlight content sanitized:', {
      original: input.substring(0, 50) + '...',
      sanitized: clean.substring(0, 50) + '...'
    })
  }

  return clean
}

// SECURITY: Single entry point for highlights JSON, shared by the JSON and ZIP imports
export function parseHighlightsJSON(jsonText: string): ArticleWithHighlights[] {
  const parsedHighlights = JSON.parse(jsonText) as ArticleWithHighlights[]

  return parsedHighlights
    .map((article) => ({
      url: sanitizeUrl(article.url || ""),
      title: sanitizeString(article.title || ""),
      highlights: article.highlights.map((highlight) => ({
        quote: sanitizeHighlight(highlight.quote || ""),
        created_at: highlight.created_at || 0,
      })),
    }))
    .filter((article) => article.url) // Filter out articles with invalid URLs
}
