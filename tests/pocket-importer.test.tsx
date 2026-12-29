import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import JSZip from 'jszip'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { loadCompressedFromLocalStorage } from '@/lib/compression'
import PocketImporter from '@/pocket-importer'

const CSV = `title,url,time_added,tags,status
Good & fine,https://example.com/a?x=1&y=2,1700000000,news|*,archive
<b>Bold</b>,https://example.com/b,1700000001,,unread
Evil,javascript:alert(1),1700000002,,unread
`
const HIGHLIGHTS = JSON.stringify([
  { url: 'https://example.com/b', title: 'Bold', highlights: [{ quote: 'hello <img src=x onerror=alert(1)>world', created_at: 1 }] },
  { url: 'javascript:alert(1)', title: 'Evil', highlights: [{ quote: 'q', created_at: 1 }] },
])

const alertMock = vi.fn()

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  alertMock.mockReset()
  vi.stubGlobal('alert', alertMock)
  Element.prototype.scrollIntoView = vi.fn()
  for (const method of ['log', 'warn', 'error'] as const) vi.spyOn(console, method).mockImplementation(() => {})
})
afterEach(cleanup)

async function uploadZip(files: Record<string, string>) {
  const zip = new JSZip()
  for (const [name, content] of Object.entries(files)) zip.file(name, content)
  const file = new File([await zip.generateAsync({ type: 'arraybuffer' })], 'export.zip')
  const input = document.querySelector('#zip-upload') as HTMLInputElement
  fireEvent.change(input, { target: { files: [file] } })
  await waitFor(() => expect(alertMock).toHaveBeenCalled())
}

const stored = () => loadCompressedFromLocalStorage('mypocket-reader-data').data

it('imports a ZIP, sanitizing both articles and highlights', async () => {
  render(<PocketImporter />)
  await uploadZip({ 'part.csv': CSV, 'annotations/h.json': HIGHLIGHTS })

  expect(alertMock).toHaveBeenCalledWith('Successfully imported articles CSV and highlights JSON from ZIP file.')
  // Articles and highlights are saved in separate debounced writes
  await waitFor(() => expect(stored()?.highlightData).toHaveLength(1))
  expect(stored().articles).toHaveLength(2)
  expect(stored().articles[0]).toMatchObject({
    title: 'Good & fine',
    url: 'https://example.com/a?x=1&y=2',
    status: 'read',
    isFavorite: true,
    parsedTags: ['news'],
  })
  expect(stored().articles[1].title).toBe('Bold')
  expect(stored().highlightData).toEqual([
    { url: 'https://example.com/b', title: 'Bold', highlights: [{ quote: 'hello world', created_at: 1 }] },
  ])
  expect(document.querySelector('a[href^="javascript:"]')).toBeNull()
})

it('reports a ZIP with no usable files', async () => {
  render(<PocketImporter />)
  await uploadZip({ 'readme.txt': 'hi' })
  expect(alertMock).toHaveBeenCalledWith('No CSV or JSON files found in the ZIP archive.')
})

it('rejects unsafe URLs and duplicates when adding an article, and accepts valid ones', async () => {
  render(<PocketImporter />)
  // The button only appears once articles and highlights have both been imported
  await uploadZip({ 'a.csv': CSV, 'h.json': HIGHLIGHTS })
  fireEvent.click(await screen.findByRole('button', { name: 'Add Article' }))
  const url = screen.getByPlaceholderText('https://example.com/article')
  const submit = (value: string) => {
    fireEvent.change(url, { target: { value } })
    fireEvent.click(screen.getAllByRole('button', { name: /^(add|save)( article)?$/i }).at(-1)!)
  }

  submit('javascript:alert(1)')
  expect(alertMock).toHaveBeenLastCalledWith('Please enter a valid URL starting with http:// or https://.')
  submit('https://example.com/b')
  expect(alertMock).toHaveBeenLastCalledWith('An article with this URL already exists.')
  submit('https://example.com/new')
  await waitFor(() => expect(stored().articles).toHaveLength(3))
  expect(stored().articles[0]).toMatchObject({ url: 'https://example.com/new', status: 'unread' })
})

it('restores saved articles on load', async () => {
  const first = render(<PocketImporter />)
  await uploadZip({ 'a.csv': CSV })
  await waitFor(() => expect(stored()?.articles).toHaveLength(2))
  first.unmount()

  render(<PocketImporter />)
  expect(await screen.findByText('Good & fine')).toBeTruthy()
})
