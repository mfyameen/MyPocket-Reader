import type JSZip from "jszip"
import { assertFileSize, ImportLimitError, MAX_IMPORT_SIZE, MAX_ZIP_ENTRIES, readZipEntryText } from "@/lib/import-limits"
import { combineHighlights, parseTagsAndFavorites } from "@/lib/library"
import { parseHighlightsJSON, sanitizeString, sanitizeUrl } from "@/lib/sanitize"
import type { Article, Library } from "@/lib/types"

export type ImportKind = "zip" | "csv" | "json"

export interface ImportResult {
  library: Library
  /** Problems with individual files; the rest of the import is still usable */
  errors: string[]
}

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : "Unknown error")

// Spreadsheet apps run cells starting with these as formulas. Exports put an
// apostrophe in front (Papa Parse's escapeFormulae) and imports take it off again.
const unescapeFormula = (value: string) => value.replace(/^'(?=[=+\-@\t\r])/, "")

export async function parseArticlesCSV(csvText: string): Promise<Article[]> {
  const { default: Papa } = await import("papaparse")
  const { data } = Papa.parse<Record<string, string | undefined>>(csvText, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (header) => header.trim(),
    transform: (value) => value.trim(),
  })

  // SECURITY: Everything from the file is sanitized before use
  const articles: Article[] = []
  for (const row of data) {
    const url = sanitizeUrl(row.url || "")
    if (row.url && !url) continue // Unsafe or invalid URL
    const title = sanitizeString(unescapeFormula(row.title || ""))
    if (!title && !url) continue
    const tagString = sanitizeString(unescapeFormula(row.tags || ""))
    const status = sanitizeString(row.status || "") || "unread"
    const { tags, isFavorite } = parseTagsAndFavorites(tagString)
    articles.push({
      title,
      url,
      time_added: Number.parseInt(row.time_added || "") || 0,
      tags: tagString,
      status: status === "archive" ? "read" : status, // Archived items are read items in Pocket
      isFavorite,
      parsedTags: tags,
    })
  }
  if (articles.length === 0) throw new Error("No valid articles found.")
  return articles
}

/** Reads every CSV and JSON file in a ZIP. Large Pocket exports are split into several of each. */
async function readZip(file: File): Promise<ImportResult> {
  const { default: Zip } = await import("jszip")
  let zip: JSZip
  try {
    zip = await new Zip().loadAsync(file)
  } catch {
    throw new Error("This isn't a valid ZIP file.")
  }

  const allEntries = Object.values(zip.files)
  if (allEntries.length > MAX_ZIP_ENTRIES) {
    throw new ImportLimitError(`This ZIP contains too many files. The maximum is ${MAX_ZIP_ENTRIES}.`)
  }
  const entries = allEntries
    // macOS adds hidden "__MACOSX/._name.csv" copies that aren't real CSV files
    .filter((entry) => !entry.dir && !/(^|\/)(\.|__MACOSX\/)/.test(entry.name) && /\.(csv|json)$/i.test(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  if (entries.length === 0) throw new Error("No CSV or JSON files found in the ZIP archive.")

  const library: Library = { articles: [], highlightData: [] }
  const errors: string[] = []
  let remaining = MAX_IMPORT_SIZE
  for (const entry of entries) {
    try {
      const text = await readZipEntryText(entry, remaining)
      remaining -= new Blob([text]).size
      if (/\.csv$/i.test(entry.name)) {
        library.articles = library.articles.concat(await parseArticlesCSV(text))
      } else {
        library.highlightData = combineHighlights(library.highlightData, parseHighlightsJSON(text))
      }
    } catch (error) {
      if (error instanceof ImportLimitError) {
        throw new ImportLimitError("This ZIP holds more than 50MB of data, so nothing was imported.")
      }
      errors.push(`${entry.name}: ${errorMessage(error)}`)
    }
  }
  return { library, errors }
}

export async function readImportFile(kind: ImportKind, file: File): Promise<ImportResult> {
  assertFileSize(file)
  if (kind === "zip") return readZip(file)
  const text = await file.text()
  const library: Library =
    kind === "csv"
      ? { articles: await parseArticlesCSV(text), highlightData: [] }
      : { articles: [], highlightData: combineHighlights([], parseHighlightsJSON(text)) }
  return { library, errors: [] }
}

/** Builds the export ZIP, in the same format that imports accept */
export async function buildExportZip({ articles, highlightData }: Library): Promise<Uint8Array<ArrayBuffer>> {
  const [{ default: Zip }, { default: Papa }] = await Promise.all([import("jszip"), import("papaparse")])
  const fields = ["title", "url", "time_added", "tags", "status"]
  const data = articles.map((article) => [
    article.title,
    article.url,
    article.time_added.toString(),
    article.tags,
    article.status || "unread",
  ])

  const zip = new Zip()
  // Encode first: JSZip corrupts emoji that fall on a chunk boundary in long strings
  const encoder = new TextEncoder()
  zip.file("articles.csv", encoder.encode(Papa.unparse({ fields, data }, { escapeFormulae: true })))
  if (highlightData.length > 0) {
    zip.file("highlights.json", encoder.encode(JSON.stringify(highlightData, null, 2)))
  }
  return (await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" })) as Uint8Array<ArrayBuffer>
}
