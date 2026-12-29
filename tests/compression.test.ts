import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  compressData,
  decompressData,
  loadCompressedFromLocalStorage,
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
  })

  it('reads the old uncompressed format', () => {
    localStorage.setItem(KEY, JSON.stringify(data))
    const loaded = loadCompressedFromLocalStorage(KEY)
    expect(loaded.metadata?.version).toBe('legacy')
    expect(loaded.data).toEqual(data)
  })
})
