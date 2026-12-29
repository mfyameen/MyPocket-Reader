import { useCallback, useEffect, useRef, useState } from "react"
import type { Notify } from "@/components/toaster"
import { formatBytes, loadCompressedFromLocalStorage, saveCompressedToLocalStorage } from "@/lib/compression"
import { addMissingArticles, EMPTY_LIBRARY } from "@/lib/library"
import type { Library } from "@/lib/types"

export const CACHE_KEY = "mypocket-reader-data"

// Browsers cap localStorage at about 5 million characters per site
const STORAGE_WARNING_LENGTH = 4_000_000

export interface CacheInfo {
  timestamp: number
  size: string
}

/** The user's library, kept in localStorage and in step with other open tabs */
export function useLibrary(notify: Notify) {
  const [library, setLibrary] = useState<Library>(EMPTY_LIBRARY)
  const [isLoading, setIsLoading] = useState(true)
  const [cacheInfo, setCacheInfo] = useState<CacheInfo | null>(null)
  // The library as last read from or written to storage. Only other values need saving,
  // which stops two tabs from endlessly re-saving each other's data.
  const stored = useRef<Library | null>(EMPTY_LIBRARY)
  const warnedAboutSize = useRef(false)

  const load = useCallback(() => {
    const { data, metadata } = loadCompressedFromLocalStorage(CACHE_KEY)
    if (!Array.isArray(data?.articles) || !Array.isArray(data?.highlightData)) {
      stored.current = EMPTY_LIBRARY
      setLibrary(EMPTY_LIBRARY)
      setCacheInfo(null)
      return
    }
    const loaded: Library = { articles: data.articles, highlightData: data.highlightData }
    // Data in the old uncompressed format is saved again in the new one
    stored.current = metadata?.version.startsWith("legacy") ? null : loaded
    setLibrary(addMissingArticles(loaded))
    setCacheInfo({ timestamp: data.timestamp, size: formatBytes(metadata?.compressedSize ?? 0) })
  }, [])

  useEffect(() => {
    // localStorage is only readable after mount, so this state can't be set during render
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
    setIsLoading(false)

    const onStorage = (event: StorageEvent) => {
      if (event.key === CACHE_KEY || event.key === null) load()
    }
    // A page restored by the back button missed any storage events in between
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) load()
    }
    window.addEventListener("storage", onStorage)
    window.addEventListener("pageshow", onPageShow)
    return () => {
      window.removeEventListener("storage", onStorage)
      window.removeEventListener("pageshow", onPageShow)
    }
  }, [load])

  useEffect(() => {
    if (library === stored.current) return

    const save = () => {
      if (library === stored.current) return
      stored.current = library
      const timestamp = Date.now()
      try {
        const metadata = saveCompressedToLocalStorage(CACHE_KEY, { ...library, timestamp })
        setCacheInfo({ timestamp, size: formatBytes(metadata.compressedSize) })
      } catch (error) {
        console.error("Failed to save the library:", error)
        notify("Your browser's storage is full, so your latest changes weren't saved. Export a backup now.", {
          type: "error",
        })
        return
      }
      if (!warnedAboutSize.current && (localStorage.getItem(CACHE_KEY)?.length ?? 0) > STORAGE_WARNING_LENGTH) {
        warnedAboutSize.current = true
        notify("Your library is close to your browser's storage limit. Consider exporting a backup.")
      }
    }

    // Batch rapid updates, but don't lose the last one if the page closes first
    const timeoutId = setTimeout(save, 100)
    window.addEventListener("pagehide", save)
    return () => {
      clearTimeout(timeoutId)
      window.removeEventListener("pagehide", save)
    }
  }, [library, notify])

  const clear = useCallback(() => {
    localStorage.removeItem(CACHE_KEY)
    stored.current = EMPTY_LIBRARY
    setLibrary(EMPTY_LIBRARY)
    setCacheInfo(null)
  }, [])

  return { library, setLibrary, isLoading, cacheInfo, clear }
}
