import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  compressData,
  decompressData,
  getCompressionStats,
  loadCompressedFromLocalStorage,
  migrateToCompressed,
  saveCompressedToLocalStorage,
} from '@/lib/compression'

const KEY = 'test-key'
const data = { articles: Array.from({ length: 50 }, (_, i) => ({ title: `Article ${i} é 日本`, url: 'https://example.com' })) }

beforeEach(() => {
  localStorage.clear()
  for (const method of ['log', 'warn', 'error'] as const) vi.spyOn(console, method).mockImplementation(() => {})
})

describe('compression', () => {
  it('round-trips a string', () => {
    const text = JSON.stringify(data)
    const result = compressData(text)
    expect(result.compressedSize).toBeLessThan(result.originalSize)
    expect(decompressData(result.compressed)).toBe(text)
  })

  it.each([true, false])('round-trips through localStorage (compression: %s)', (useCompression) => {
    saveCompressedToLocalStorage(KEY, data, useCompression)
    expect(loadCompressedFromLocalStorage(KEY).data).toEqual(data)
  })

  it('returns null when nothing is stored', () => {
    expect(loadCompressedFromLocalStorage(KEY)).toEqual({ data: null, metadata: null })
    expect(getCompressionStats(KEY)).toBeNull()
    expect(migrateToCompressed(KEY)).toBe(false)
  })

  it('migrates legacy uncompressed data without losing anything', () => {
    localStorage.setItem(KEY, JSON.stringify(data))
    expect(loadCompressedFromLocalStorage(KEY).metadata?.version).toBe('legacy')
    expect(migrateToCompressed(KEY)).toBe(true)
    const migrated = loadCompressedFromLocalStorage(KEY)
    expect(migrated.metadata?.version).toBe('v1')
    expect(migrated.data).toEqual(data)
  })
})
