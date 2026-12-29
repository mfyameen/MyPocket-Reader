import { useEffect, useRef, useState } from "react"
import { Database, Download, Trash2, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { CacheInfo } from "@/hooks/use-library"

const formatCacheDate = (timestamp: number) =>
  new Date(timestamp).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })

interface CacheMenuProps {
  cacheInfo: CacheInfo
  hasArticles: boolean
  onUpload: () => void
  onExport: () => void
  onClear: () => void
}

export function CacheMenu({ cacheInfo, hasArticles, onUpload, onExport, onClear }: CacheMenuProps) {
  const [open, setOpen] = useState(false)
  const [confirmingClear, setConfirmingClear] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const close = () => {
    setOpen(false)
    setConfirmingClear(false)
  }

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      setOpen(false)
      setConfirmingClear(false)
      triggerRef.current?.focus()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open])

  const cachedAt = formatCacheDate(cacheInfo.timestamp)

  return (
    <div className="relative">
      <Button
        ref={triggerRef}
        variant="ghost"
        size="sm"
        onClick={() => (open ? close() : setOpen(true))}
        className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
        title={`Cached: ${cachedAt} (${cacheInfo.size})`}
        aria-label="Library data"
        aria-expanded={open}
      >
        <Database className="h-4 w-4" />
      </Button>

      {open && (
        <>
          {/* Click outside to close */}
          <div className="fixed inset-0 z-40" onClick={close} />
          <div className="absolute top-full right-0 sm:right-0 left-0 sm:left-auto mt-2 bg-background border border-border rounded-md shadow-lg p-3 min-w-64 max-w-80 z-50">
            <div className="space-y-3">
              <div className="text-xs text-muted-foreground">
                <div className="font-medium mb-1">Cache Information</div>
                <div>Cached: {cachedAt}</div>
                <div>Size: {cacheInfo.size}</div>
              </div>

              <div className="flex flex-col gap-2">
                <Button
                  onClick={() => {
                    onUpload()
                    close()
                  }}
                  variant="outline"
                  size="sm"
                  className="w-full justify-start"
                >
                  <Upload className="h-3 w-3 mr-2" />
                  Upload
                </Button>

                {hasArticles && (
                  <Button
                    onClick={() => {
                      onExport()
                      close()
                    }}
                    variant="outline"
                    size="sm"
                    className="w-full justify-start"
                  >
                    <Download className="h-3 w-3 mr-2" />
                    Export
                  </Button>
                )}

                {confirmingClear ? (
                  <div className="space-y-2">
                    <div role="status" className="text-xs text-muted-foreground text-center">
                      Are you sure? This deletes all your articles and highlights from this browser.
                    </div>
                    <div className="flex gap-2">
                      <Button
                        onClick={() => {
                          onClear()
                          close()
                        }}
                        variant="outline"
                        size="sm"
                        className="flex-1 text-destructive hover:text-destructive hover:bg-destructive/10 bg-transparent"
                      >
                        <Trash2 className="h-3 w-3 mr-1" />
                        Yes, Clear
                      </Button>
                      <Button onClick={() => setConfirmingClear(false)} variant="outline" size="sm" className="flex-1">
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    onClick={() => setConfirmingClear(true)}
                    variant="outline"
                    size="sm"
                    className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10 bg-transparent"
                  >
                    <Trash2 className="h-3 w-3 mr-2" />
                    Clear Cache
                  </Button>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
