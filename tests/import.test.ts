import JSZip from 'jszip'
import { beforeEach, expect, it, vi } from 'vitest'
import { buildExportZip, parseArticlesCSV, readImportFile } from '@/lib/import'
import { withTags } from '@/lib/library'
import type { Library } from '@/lib/types'

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

const HEADER = 'title,url,time_added,tags,status\n'
const highlightsFor = (url: string, quote: string) => JSON.stringify([{ url, title: 't', highlights: [{ quote, created_at: 1 }] }])

async function zipFile(files: Record<string, string>) {
  const zip = new JSZip()
  for (const [name, content] of Object.entries(files)) zip.file(name, content)
  return new File([await zip.generateAsync({ type: 'arraybuffer' })], 'export.zip')
}

it('imports every CSV and JSON file in order, ignoring macOS copies', async () => {
  const { library, errors } = await readImportFile('zip', await zipFile({
    'part_10.csv': HEADER + 'Third,https://a.com/3,1,,unread',
    'part_2.csv': HEADER + 'Second,https://a.com/2,1,,unread',
    'part_1.csv': HEADER + 'First,https://a.com/1,1,,unread',
    '__MACOSX/._part_1.csv': 'junk',
    'annotations/one.json': highlightsFor('https://a.com/1', 'q1'),
    'annotations/two.json': highlightsFor('https://a.com/2', 'q2'),
  }))
  expect(errors).toEqual([])
  expect(library.articles.map(({ title }) => title)).toEqual(['First', 'Second', 'Third'])
  expect(library.highlightData).toHaveLength(2)
})

it('names the files it could not read and imports the rest', async () => {
  const { library, errors } = await readImportFile('zip', await zipFile({
    'a.csv': HEADER + 'A,https://a.com/1,1,,unread',
    'b.json': 'not json',
    'c.json': '[{"items":[]}]',
  }))
  expect(library.articles).toHaveLength(1)
  expect(errors).toHaveLength(2)
  expect(errors[1]).toBe("c.json: This doesn't look like a Pocket highlights file.")
})

it('rejects files that are not ZIPs', async () => {
  await expect(readImportFile('zip', new File(['nope'], 'x.zip'))).rejects.toThrow("This isn't a valid ZIP file.")
})

it('skips unsafe URLs and understands Pocket statuses and favorites', async () => {
  const articles = await parseArticlesCSV(HEADER + 'Bad,javascript:alert(1),1,,unread\nGood,https://a.com,5,x|***|y,archive')
  expect(articles).toEqual([
    { title: 'Good', url: 'https://a.com', time_added: 5, tags: 'x|***|y', status: 'read', isFavorite: true, parsedTags: ['x', 'y'] },
  ])
})

it('exports formulas safely and imports everything back unchanged', async () => {
  const titles = ['=1+1', '+1', '-dash', '@someone', "'quoted'", 'a "b", c\nd', 'é日本🎉'.repeat(9000), 'x < y & z']
  const library: Library = {
    articles: titles.map((title, i) =>
      withTags({ title, url: `https://a.com/${i}`, time_added: i, tags: '', status: 'read', isFavorite: false, parsedTags: [] }, ['-t'], i % 2 === 0)),
    highlightData: [{ url: 'https://a.com/0', title: '=1', highlights: [{ quote: '=1+1 🎉', created_at: 1 }] }],
  }
  const bytes = await buildExportZip(library)
  const csv = await (await JSZip.loadAsync(bytes)).file('articles.csv')!.async('text')
  expect(csv).toContain(`"'=1+1",`)
  expect((await readImportFile('zip', new File([bytes], 'e.zip'))).library).toEqual(library)
})
