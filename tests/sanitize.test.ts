import { beforeEach, describe, expect, it, vi } from 'vitest'
import { parseHighlightsJSON, sanitizeHighlight, sanitizeString, sanitizeUrl } from '@/lib/sanitize'

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

describe.each([
  ['sanitizeString', sanitizeString],
  ['sanitizeHighlight', sanitizeHighlight],
])('%s', (_name, sanitize) => {
  it('leaves ordinary text alone', () => {
    expect(sanitize('Salt & "Pepper": café 日本語')).toBe('Salt & "Pepper": café 日本語')
  })

  it.each(['if a < b & c > d', '1 <2', 'x &lt; y < z', 'R&D <3'])('keeps %j exactly as written', (text) => {
    expect(sanitize(text)).toBe(text)
  })

  it('never turns escaped text into markup', () => {
    expect(sanitize('<b>x</b> &lt;script&gt;')).toBe('x &lt;script&gt;')
  })

  it('strips tags and keeps the text', () => {
    expect(sanitize('hello <img src=x onerror=alert(1)><b>world</b>')).toBe('hello world')
  })

  it('drops script content entirely', () => {
    expect(sanitize('a<script>alert(1)</script>b')).toBe('ab')
  })

  it('returns an empty string for empty or non-string input', () => {
    for (const value of ['', null, undefined, 42, {}]) {
      expect(sanitize(value as string)).toBe('')
    }
  })
})

describe('sanitizeUrl', () => {
  it.each(['https://example.com/a?x=1&y=2#z', 'http://example.com', 'HTTPS://EXAMPLE.COM/'])('allows %s', (url) => {
    expect(sanitizeUrl(url)).toBe(url)
  })

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)//https://example.com',
    'data:text/html,<script>alert(1)</script>',
    'file:///etc/passwd',
    'vbscript:x',
    '//example.com',
    'example.com',
    '',
  ])('blocks %j', (url) => {
    expect(sanitizeUrl(url)).toBe('')
  })
})

describe('parseHighlightsJSON', () => {
  it('sanitizes every field and drops articles with unsafe URLs', () => {
    const input = [
      { url: 'https://example.com', title: '<b>Title</b>', highlights: [{ quote: '<i>q</i>', created_at: 5 }, { quote: 'plain' }] },
      { url: 'javascript:alert(1)', title: 'bad', highlights: [] },
    ]
    expect(parseHighlightsJSON(JSON.stringify(input))).toEqual([
      { url: 'https://example.com', title: 'Title', highlights: [{ quote: 'q', created_at: 5 }, { quote: 'plain', created_at: 0 }] },
    ])
  })

  it.each(['not json', '{}', '[{"url":"https://example.com"}]'])('throws on malformed input %j', (text) => {
    expect(() => parseHighlightsJSON(text)).toThrow()
  })
})
