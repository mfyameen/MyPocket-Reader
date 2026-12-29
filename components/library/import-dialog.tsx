import { useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"

interface ImportDialogProps {
  currentCount: number
  newCount: number
  onMerge: () => void
  onReplace: () => void
  onCancel: () => void
}

/** Asks what to do with an import when there is already a library to lose */
export function ImportDialog({ currentCount, newCount, onMerge, onReplace, onCancel }: ImportDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby="import-dialog-title"
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
      className="m-auto max-w-md rounded-lg border bg-background p-6 text-foreground shadow-lg backdrop:bg-black/50"
    >
      <h2 id="import-dialog-title" className="text-lg font-semibold mb-2">
        Add to your library?
      </h2>
      <p className="text-sm text-muted-foreground mb-2">
        You have {currentCount.toLocaleString()} articles, and this file has {newCount.toLocaleString()}.
      </p>
      <ul className="text-sm text-muted-foreground list-disc pl-5 space-y-1 mb-6">
        <li>
          <strong className="text-foreground">Merge</strong> adds what&apos;s new and keeps everything you have.
        </li>
        <li>
          <strong className="text-foreground">Replace</strong> deletes your current articles and highlights first.
        </li>
      </ul>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="text-red-700 hover:text-red-700 dark:text-red-400 dark:hover:text-red-400"
          onClick={onReplace}
        >
          Replace
        </Button>
        <Button size="sm" autoFocus onClick={onMerge}>
          Merge
        </Button>
      </div>
    </dialog>
  )
}
