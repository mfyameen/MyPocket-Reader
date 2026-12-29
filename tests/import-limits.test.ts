import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { assertFileSize, assertLibrarySize, ImportLimitError, MAX_ARTICLES, readZipEntryText } from '@/lib/import-limits'

async function zipEntry(content: string) {
  const zip = new JSZip()
  zip.file('a.csv', new TextEncoder().encode(content))
  const buffer = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
  return { buffer, entry: (await JSZip.loadAsync(buffer)).file('a.csv')! }
}

describe('assertFileSize', () => {
  const file = new File(['12345'], 'a.csv')

  it('accepts files up to the limit and rejects larger ones', () => {
    expect(() => assertFileSize(file, 5)).not.toThrow()
    expect(() => assertFileSize(file, 4)).toThrow(ImportLimitError)
  })
})

it('limits the number of articles', () => {
  const articles = Array(MAX_ARTICLES + 1).fill(null)
  expect(() => assertLibrarySize({ articles, highlightData: [] })).toThrow('The maximum is 50,000')
  expect(() => assertLibrarySize({ articles: articles.slice(1), highlightData: [] })).not.toThrow()
})

describe('readZipEntryText', () => {
  it('matches the original content, including characters split across chunks', async () => {
    const text = 'a' + 'é日本🎉'.repeat(20000)
    const { entry } = await zipEntry(text)
    expect(await readZipEntryText(entry)).toBe(text)
  })

  it('reads an empty entry', async () => {
    const { entry } = await zipEntry('')
    expect(await readZipEntryText(entry)).toBe('')
  })

  it('stops a small file that expands past the limit', async () => {
    const { buffer, entry } = await zipEntry('0'.repeat(5 * 1024 * 1024))
    expect(buffer.length).toBeLessThan(20 * 1024)
    await expect(readZipEntryText(entry, 1024 * 1024)).rejects.toThrow('a.csv is too large. The maximum is 1MB.')
  })
})
