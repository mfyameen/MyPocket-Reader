import type JSZip from "jszip"
import type { Library } from "@/lib/types"

// SECURITY: Import limits, so a huge file or ZIP bomb can't exhaust browser memory
export const MAX_IMPORT_SIZE = 50 * 1024 * 1024 // 50MB, matches the storage limit
export const MAX_ZIP_ENTRIES = 1000

export const MAX_ARTICLES = 50000
export const MAX_HIGHLIGHTS = 100000

export class ImportLimitError extends Error {}

const tooLarge = (name: string, limit: number) =>
  new ImportLimitError(`${name} is too large. The maximum is ${Math.floor(limit / (1024 * 1024))}MB.`)

export function assertFileSize(file: File, limit: number = MAX_IMPORT_SIZE): void {
  if (file.size > limit) throw tooLarge(file.name, limit)
}

export function assertLibrarySize({ articles, highlightData }: Library): void {
  if (articles.length > MAX_ARTICLES) {
    throw new ImportLimitError(
      `That would be ${articles.length.toLocaleString()} articles. The maximum is ${MAX_ARTICLES.toLocaleString()}.`,
    )
  }
  const highlights = highlightData.reduce((sum, item) => sum + item.highlights.length, 0)
  if (highlights > MAX_HIGHLIGHTS) {
    throw new ImportLimitError(
      `That would be ${highlights.toLocaleString()} highlights. The maximum is ${MAX_HIGHLIGHTS.toLocaleString()}.`,
    )
  }
}

// Documented JSZip API that is missing from its type definitions
type StreamableEntry = JSZip.JSZipObject & {
  internalStream(type: "uint8array"): JSZip.JSZipStreamHelper<Uint8Array>
}

/**
 * Decompresses a ZIP entry to text, stopping as soon as the output passes the
 * limit. Sizes declared inside the ZIP can be forged, so real bytes are counted.
 */
export function readZipEntryText(entry: JSZip.JSZipObject, limit: number = MAX_IMPORT_SIZE): Promise<string> {
  return new Promise((resolve, reject) => {
    const decoder = new TextDecoder()
    const parts: string[] = []
    let size = 0
    let stopped = false

    const stream = (entry as StreamableEntry).internalStream("uint8array")
    stream
      .on("data", (chunk) => {
        if (stopped) return
        size += chunk.length
        if (size > limit) {
          stopped = true
          stream.pause()
          parts.length = 0
          reject(tooLarge(entry.name, limit))
          return
        }
        parts.push(decoder.decode(chunk, { stream: true }))
      })
      .on("error", reject)
      .on("end", () => {
        if (!stopped) resolve(parts.join("") + decoder.decode())
      })
      .resume()
  })
}
