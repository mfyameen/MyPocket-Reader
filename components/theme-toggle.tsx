"use client"

import { useSyncExternalStore } from "react"
import { useTheme } from "next-themes"
import { MoonIcon, SunIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

const subscribe = () => () => {}

export const ThemeToggle = () => {
  // False while server rendering and hydrating, true afterwards
  const mounted = useSyncExternalStore(subscribe, () => true, () => false)
  const { setTheme, resolvedTheme } = useTheme()
  const nextTheme = resolvedTheme === "dark" ? "light" : "dark"

  if (!mounted) {
    return null
  }

  return (
    <Button variant="ghost" size="sm" onClick={() => setTheme(nextTheme)} aria-label={`Switch to ${nextTheme} theme`}>
      {nextTheme === "dark" ? <MoonIcon className="h-4 w-4" /> : <SunIcon className="h-4 w-4" />}
    </Button>
  )
}
