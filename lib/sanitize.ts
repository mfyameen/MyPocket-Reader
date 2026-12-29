import DOMPurify from "dompurify"
import type { ArticleWithHighlights } from "@/lib/types"

// Removes HTML tags and returns plain text. DOMPurify normally returns HTML, which
// would turn a plain "a < b & c" into "a &lt; b &amp; c", so read the text back instead.
function stripHtml(input: string): string {
  if (!input.includes('<')) return input

  // Escape "&" so that entities already in the text are kept as written
  const fragment = DOMPurify.sanitize(input.replace(/&/g, '&amp;'), {
    ALLOWED_TAGS: [], // No HTML tags allowed
    ALLOWED_ATTR: [], // No attributes allowed
    KEEP_CONTENT: true, // Keep text content
    RETURN_DOM_FRAGMENT: true,
  })
  return fragment?.textContent ?? ''
}

// SECURITY: HTML sanitization functions to prevent XSS attacks
export function sanitizeString(input: string): string {
  if (!input || typeof input !== 'string') return ''

  // Sanitize with very strict settings - allow no HTML tags
  const clean = stripHtml(input)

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
    const clean = stripHtml(input)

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
  const clean = stripHtml(input)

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
  if (!Array.isArray(parsedHighlights) || !parsedHighlights.every((article) => Array.isArray(article?.highlights))) {
    throw new Error("This doesn't look like a Pocket highlights file.")
  }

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
