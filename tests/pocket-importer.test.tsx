import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import JSZip from 'jszip'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadCompressedFromLocalStorage, saveCompressedToLocalStorage } from '@/lib/compression'
import PocketImporter from '@/pocket-importer'

const KEY = 'mypocket-reader-data'
const HEADER = 'title,url,time_added,tags,status\n'
const CSV = `${HEADER}Good & fine,https://example.com/a?x=1&y=2,1700000000,news|*,archive
<b>Bold</b>,https://example.com/b,1700000001,,unread
Evil,javascript:alert(1),1700000002,,unread
`
const HIGHLIGHTS = JSON.stringify([
  { url: 'https://example.com/b', title: 'Bold', highlights: [{ quote: 'hello <img src=x onerror=alert(1)>world', created_at: 1 }] },
  { url: 'javascript:alert(1)', title: 'Evil', highlights: [{ quote: 'q', created_at: 1 }] },
])
const FILES = { 'a.csv': CSV, 'h.json': HIGHLIGHTS }

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState({}, '', '/')
  Element.prototype.scrollIntoView = vi.fn()
  // jsdom has no modal dialogs
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  for (const method of ['warn', 'error'] as const) vi.spyOn(console, method).mockImplementation(() => {})
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

async function upload(files: Record<string, string>) {
  const zip = new JSZip()
  for (const [name, content] of Object.entries(files)) zip.file(name, content)
  const file = new File([await zip.generateAsync({ type: 'arraybuffer' })], 'export.zip')
  fireEvent.change(screen.getByLabelText('Pocket export ZIP'), { target: { files: [file] } })
}

const stored = () => loadCompressedFromLocalStorage(KEY).data
const titles = () => screen.queryAllByRole('article').map((card) => card.getAttribute('aria-label'))
const card = (name: string) => within(screen.getByRole('article', { name }))
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const many = (count: number) =>
  HEADER + Array.from({ length: count }, (_, i) => `Article ${i},https://example.com/${i},${i},,unread`).join('\n')

async function renderWithLibrary() {
  const view = render(<PocketImporter />)
  await upload(FILES)
  await waitFor(() => expect(stored()?.articles).toHaveLength(2))
  return view
}

describe('importing', () => {
  it('imports a ZIP, sanitizing both articles and highlights', async () => {
    await renderWithLibrary()
    expect(screen.getByText('Imported 2 articles and 1 highlights.')).toBeTruthy()
    expect(stored().articles[0]).toMatchObject({
      title: 'Good & fine', url: 'https://example.com/a?x=1&y=2', status: 'read', isFavorite: true, parsedTags: ['news'],
    })
    expect(stored().highlightData).toEqual([
      { url: 'https://example.com/b', title: 'Bold', highlights: [{ quote: 'hello world', created_at: 1 }] },
    ])
    expect(document.querySelector('a[href^="javascript:"]')).toBeNull()
  })

  it.each([
    [{ 'readme.txt': 'hi' }, /No CSV or JSON files found/],
    [Object.fromEntries(Array.from({ length: 1001 }, (_, i) => [`${i}.txt`, ''])), /too many files. The maximum is 1000/],
    [{ 'h.json': 'not json' }, /h\.json: /],
  ])('explains why an import failed (%#)', async (files, message) => {
    render(<PocketImporter />)
    await upload(files as Record<string, string>)
    expect((await screen.findByRole('alert')).textContent).toMatch(message)
    expect(stored()).toBeNull()
  })

  it('shows highlights that have no matching article', async () => {
    render(<PocketImporter />)
    await upload({
      'a.csv': HEADER + 'One,https://example.com/1,1,,unread',
      'h.json': JSON.stringify([{ url: 'https://example.com/x', title: 'Orphan', highlights: [{ quote: 'lost', created_at: 5 }] }]),
    })
    await waitFor(() => expect(titles()).toEqual(['One', 'Orphan']))
    expect(screen.getByText('"lost"')).toBeTruthy()
  })

  describe('into an existing library', () => {
    beforeEach(async () => {
      await renderWithLibrary()
      click('Library data')
      click('Upload')
      await upload({ 'a.csv': HEADER + 'New,https://example.com/new,1,,unread' })
      await screen.findByRole('dialog')
    })

    it('merges', async () => {
      click('Merge')
      await waitFor(() => expect(titles()).toEqual(['Good & fine', 'Bold', 'New']))
      expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('replaces', async () => {
      click('Replace')
      await waitFor(() => expect(titles()).toEqual(['New']))
      await waitFor(() => expect(stored().highlightData).toEqual([]))
    })

    it('changes nothing when canceled', () => {
      click('Cancel')
      expect(titles()).toEqual(['Good & fine', 'Bold'])
    })
  })
})

describe('managing articles', () => {
  beforeEach(async () => {
    await renderWithLibrary()
  })

  it('marks read and favorite, and saves both', async () => {
    fireEvent.click(card('Bold').getByRole('button', { name: 'Mark as read' }))
    fireEvent.click(card('Bold').getByRole('button', { name: 'Add to favorites' }))
    fireEvent.click(card('Good & fine').getByRole('button', { name: 'Remove from favorites' }))
    await waitFor(() => expect(stored().articles[1]).toMatchObject({ status: 'read', isFavorite: true, tags: '*' }))
    expect(stored().articles[0]).toMatchObject({ isFavorite: false, tags: 'news' })
  })

  it('deletes an article with its highlights, and undoes it', async () => {
    const before = stored()
    fireEvent.click(card('Bold').getByRole('button', { name: 'Delete article' }))
    await waitFor(() => expect(stored().articles).toHaveLength(1))
    expect(stored().highlightData).toEqual([])
    click('Undo')
    await waitFor(() => expect(stored().articles).toEqual(before.articles))
    expect(stored().highlightData).toEqual(before.highlightData)
  })

  it('adds, deletes and restores a highlight', async () => {
    fireEvent.click(card('Bold').getByRole('button', { name: 'Add highlight' }))
    fireEvent.change(screen.getByLabelText('New highlight'), { target: { value: 'second' } })
    fireEvent.click(card('Bold').getByRole('button', { name: 'Save' }))
    const quotes = () => stored().highlightData[0]?.highlights.map((h: { quote: string }) => h.quote)
    await waitFor(() => expect(quotes()).toEqual(['hello world', 'second']))

    fireEvent.click(card('Bold').getAllByRole('button', { name: 'Delete highlight' })[0])
    await waitFor(() => expect(quotes()).toEqual(['second']))
    click('Undo')
    await waitFor(() => expect(quotes()).toEqual(['hello world', 'second']))
  })

  it('edits a title', async () => {
    fireEvent.click(card('Bold').getByRole('button', { name: 'Edit title' }))
    fireEvent.change(screen.getByLabelText('Article title'), { target: { value: 'Renamed' } })
    fireEvent.keyDown(screen.getByLabelText('Article title'), { key: 'Enter' })
    await waitFor(() => expect(stored().articles[1].title).toBe('Renamed'))
  })

  it('validates and adds a new article, including an unconfirmed tag', async () => {
    click('Add Article')
    const url = screen.getByLabelText(/^URL/)
    const submit = (value: string) => {
      fireEvent.change(url, { target: { value } })
      fireEvent.click(screen.getAllByRole('button', { name: 'Add Article' }).at(-1)!)
    }
    submit('javascript:alert(1)')
    expect(screen.getByRole('alert').textContent).toBe('Please enter a valid URL starting with http:// or https://.')
    submit('https://example.com/b')
    expect(screen.getByRole('alert').textContent).toBe('An article with this URL already exists.')
    fireEvent.change(screen.getByLabelText(/^Tags/), { target: { value: 'typed' } })
    submit('https://example.com/new')
    await waitFor(() => expect(stored().articles).toHaveLength(3))
    expect(stored().articles[0]).toMatchObject({ url: 'https://example.com/new', parsedTags: ['typed'], status: 'unread' })
  })

  it('hides Add Article while the upload section is open', () => {
    click('Library data')
    click('Upload')
    expect(screen.queryByRole('button', { name: 'Add Article' })).toBeNull()
  })
})

describe('finding articles', () => {
  it('filters by tag, status and highlight text', async () => {
    await renderWithLibrary()
    click('news')
    expect(titles()).toEqual(['Good & fine'])
    click('Clear All Tags')
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'HELLO' } })
    await waitFor(() => expect(titles()).toEqual(['Bold']))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'nothing' } })
    await screen.findByText('No results')
  })

  it('returns to page 1 when a filter changes', async () => {
    render(<PocketImporter />)
    await upload({ 'a.csv': many(200) })
    await screen.findByText('Article 0')
    fireEvent.keyDown(window, { key: 'ArrowRight', altKey: true })
    expect(window.location.search).toBe('')
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    await screen.findByText('Article 25')
    expect(window.location.search).toBe('?page=2')

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Article 1' } })
    expect(await screen.findByText('Article 1')).toBeTruthy()
    expect(window.location.search).toBe('')
    expect(screen.queryByText('Article 125')).toBeNull()
  })

  it('stays on a real page when the last one empties', async () => {
    render(<PocketImporter />)
    await upload({ 'a.csv': many(26) })
    await screen.findByText('Article 0')
    fireEvent.keyDown(window, { key: 'End' })
    fireEvent.click(card('Article 25').getByRole('button', { name: 'Delete article' }))
    expect(titles()).toHaveLength(25)
  })
})

describe('storage', () => {
  const save = (articles: object[]) => saveCompressedToLocalStorage(KEY, { articles, highlightData: [], timestamp: 1 })
  const article = (title: string) => ({
    title, url: `https://example.com/${title}`, time_added: 1, tags: '', status: 'unread', isFavorite: false, parsedTags: [],
  })

  it('restores saved articles and the page from the URL', async () => {
    save(Array.from({ length: 60 }, (_, i) => article(`Article ${i}`)))
    window.history.replaceState({}, '', '/?page=2')
    render(<PocketImporter />)
    expect(await screen.findByText('Article 25')).toBeTruthy()
    expect(window.location.search).toBe('?page=2')
  })

  it('picks up changes from another tab without saving them again', async () => {
    save([article('one')])
    render(<PocketImporter />)
    save([article('one'), article('two')])
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: KEY })))
    expect(titles()).toEqual(['one', 'two'])
    await new Promise((resolve) => setTimeout(resolve, 200))
    expect(setItem).not.toHaveBeenCalled()
  })

  it('compresses a library saved in the old format', async () => {
    localStorage.setItem(KEY, JSON.stringify({ articles: [article('old')], highlightData: [], timestamp: 1 }))
    render(<PocketImporter />)
    expect(titles()).toEqual(['old'])
    await waitFor(() => expect(loadCompressedFromLocalStorage(KEY).metadata?.version).toBe('v1'))
    expect(stored().articles).toEqual([article('old')])
  })

  it('saves a pending change when the page closes', async () => {
    save([article('one')])
    render(<PocketImporter />)
    fireEvent.click(card('one').getByRole('button', { name: 'Mark as read' }))
    window.dispatchEvent(new Event('pagehide'))
    expect(stored().articles[0].status).toBe('read')
  })

  it('warns when the browser storage is full', async () => {
    save([article('one')])
    render(<PocketImporter />)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    fireEvent.click(card('one').getByRole('button', { name: 'Mark as read' }))
    expect((await screen.findByRole('alert')).textContent).toMatch(/storage is full/)
  })
})
