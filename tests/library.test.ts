import { describe, expect, it } from 'vitest'
import { addMissingArticles, combineHighlights, mergeLibraries, removeArticle, restoreArticle, withTags } from '@/lib/library'
import type { Article, Library } from '@/lib/types'

const article = (id: string, changes: Partial<Article> = {}): Article => ({
  title: `Title ${id}`, url: `https://example.com/${id}`, time_added: 1, tags: '', status: 'unread', isFavorite: false, parsedTags: [], ...changes,
})
const highlights = (id: string, ...quotes: string[]) => ({
  url: `https://example.com/${id}`, title: `Title ${id}`, highlights: quotes.map((quote, i) => ({ quote, created_at: 10 - i })),
})
const library = (articles: Article[], highlightData: Library['highlightData'] = []): Library => ({ articles, highlightData })

describe('mergeLibraries', () => {
  it('keeps local articles and edits, and adds what is new', () => {
    const mine = article('mine')
    const edited = withTags(article('a', { title: 'My title', status: 'read' }), ['x'], true)
    const merged = mergeLibraries(
      library([mine, edited], [highlights('a', 'one')]),
      library([withTags(article('a'), ['x', 'y'], false), article('b')], [highlights('a', 'one', 'two')]),
    )
    expect(merged.articles).toEqual([mine, { ...edited, parsedTags: ['x', 'y'], tags: 'x|y|*' }, article('b')])
    expect(merged.highlightData[0].highlights.map((h) => h.quote)).toEqual(['one', 'two'])
  })

  it('changes nothing when the same data is imported again', () => {
    const current = library([article('a'), article('a', { title: 'Duplicate' }), article('b')], [highlights('a', 'one')])
    expect(mergeLibraries(current, structuredClone(current))).toEqual(current)
  })

  it('fills in a missing title', () => {
    const untitled = article('a', { title: 'https://example.com/a' })
    expect(mergeLibraries(library([untitled]), library([article('a')])).articles[0].title).toBe('Title a')
  })

  it('replaces placeholder details once the real article arrives', () => {
    const placeholder = addMissingArticles(library([], [highlights('a', 'one')]))
    const real = withTags(article('a', { status: 'read', time_added: 99 }), ['t'], true)
    expect(mergeLibraries(placeholder, library([real])).articles).toEqual([real])
  })

  it('does not combine articles that have no URL', () => {
    const noUrl = (title: string) => article('', { title, url: '' })
    expect(mergeLibraries(library([noUrl('one')]), library([noUrl('two')])).articles).toHaveLength(2)
  })
})

describe('addMissingArticles', () => {
  it('creates articles only for highlights that have none', () => {
    const result = addMissingArticles(library([article('a')], [highlights('a', 'x'), highlights('b', 'y', 'z')]))
    expect(result.articles).toHaveLength(2)
    expect(result.articles[1]).toMatchObject({ url: 'https://example.com/b', time_added: 9, fromHighlights: true })
  })

  it('returns the same object when nothing is missing', () => {
    const complete = library([article('a')], [highlights('a', 'x')])
    expect(addMissingArticles(complete)).toBe(complete)
  })
})

it('combineHighlights joins entries for the same URL', () => {
  expect(combineHighlights([], [highlights('a', 'x'), highlights('a', 'x', 'y')])[0].highlights).toHaveLength(2)
})

describe('removeArticle', () => {
  it('can be undone exactly', () => {
    const [a, b, c] = ['a', 'b', 'c'].map((id) => article(id))
    const before = library([a, b, c], [highlights('b', 'x')])
    const after = removeArticle(before, b)
    expect(after).toEqual(library([a, c]))
    expect(restoreArticle(after, b, 1, before.highlightData[0].highlights)).toEqual(before)
  })

  it('keeps the highlights while another article shares the URL', () => {
    const [first, second] = [article('a'), article('a', { title: 'Copy' })]
    const after = removeArticle(library([first, second], [highlights('a', 'x')]), first)
    expect(after.articles).toEqual([second])
    expect(after.highlightData).toHaveLength(1)
  })
})
