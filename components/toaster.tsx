"use client"

import { useCallback, useRef, useState } from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"

interface ToastOptions {
  type?: "info" | "error"
  action?: { label: string; onClick: () => void }
}

interface Toast extends ToastOptions {
  id: number
  message: string
}

export type Notify = (message: string, options?: ToastOptions) => void

const DISMISS_AFTER_MS = 8000

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(0)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const notify = useCallback<Notify>(
    (message, options) => {
      const id = nextId.current++
      setToasts((current) => [...current.slice(-3), { id, message, ...options }])
      // Errors stay until dismissed, so they can't be missed
      if (options?.type !== "error") setTimeout(() => dismiss(id), DISMISS_AFTER_MS)
    },
    [dismiss],
  )

  return { toasts, notify, dismiss }
}

export function Toaster({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: number) => void }) {
  return (
    <div
      role="region"
      aria-label="Notifications"
      aria-live="polite"
      className="fixed top-4 inset-x-4 sm:left-auto sm:w-96 z-50 space-y-2 pointer-events-none"
    >
      {toasts.map(({ id, message, type, action }) => (
        <div
          key={id}
          role={type === "error" ? "alert" : undefined}
          className={`pointer-events-auto flex items-center gap-2 rounded-md border bg-background p-3 text-sm shadow-lg ${
            type === "error" ? "border-red-600 dark:border-red-400" : "border-border"
          }`}
        >
          <p className="flex-1 min-w-0 break-words whitespace-pre-line">{message}</p>
          {action && (
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => {
                action.onClick()
                dismiss(id)
              }}
            >
              {action.label}
            </Button>
          )}
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label="Dismiss" onClick={() => dismiss(id)}>
            <X className="h-3 w-3" />
          </Button>
        </div>
      ))}
    </div>
  )
}
