import { BarChart3, ChevronDown, ChevronUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { Filters } from "@/hooks/use-filtered-articles"

export interface Stats {
  total: number
  read: number
  unread: number
  favorites: number
  highlighted: number
  highlights: number
}

interface StatsStripProps {
  stats: Stats
  filters: Filters
  onFilter: (changes: Partial<Filters>) => void
  onShowAll: () => void
  open: boolean
  onToggle: () => void
}

const numberClass = "block text-sm sm:text-base lg:text-lg font-bold"

export function StatsStrip({ stats, filters, onFilter, onShowAll, open, onToggle }: StatsStripProps) {
  const statButton = (label: string, value: number, color: string, onClick: () => void, pressed?: boolean) => (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={`hover:bg-muted/50 p-1 sm:p-2 rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        pressed ? "bg-muted" : ""
      }`}
    >
      <span className={`${numberClass} ${color}`}>{value}</span>
      <span className="block text-muted-foreground text-xs">{label}</span>
    </button>
  )

  return (
    <section aria-label="Statistics" className="bg-muted/30 rounded-lg mb-3 sm:mb-4">
      <div className="flex items-center justify-between p-2 sm:p-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-sm font-medium text-muted-foreground">Statistics</h2>
          {!open && (
            <div className="flex items-center gap-3 ml-3 text-xs text-muted-foreground">
              <span>{stats.total} articles</span>
              <span>
                {stats.read}R / {stats.unread}U
              </span>
              <span>{stats.favorites}⭐</span>
            </div>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onToggle}
          className="h-7 w-7 p-0 sm:h-8 sm:w-8"
          aria-label={open ? "Hide statistics" : "Show statistics"}
          aria-expanded={open}
        >
          {open ? <ChevronUp className="h-3 w-3 sm:h-4 sm:w-4" /> : <ChevronDown className="h-3 w-3 sm:h-4 sm:w-4" />}
        </Button>
      </div>

      {open && (
        <div className="px-2 pb-2 sm:px-3 sm:pb-3">
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-4 text-center text-xs sm:text-sm">
            {statButton("Total", stats.total, "text-blue-700 dark:text-blue-400", onShowAll)}
            {statButton(
              "Read",
              stats.read,
              "text-green-700 dark:text-green-400",
              () => onFilter({ status: filters.status === "read" ? "all" : "read" }),
              filters.status === "read",
            )}
            {statButton(
              "Unread",
              stats.unread,
              "text-orange-700 dark:text-orange-400",
              () => onFilter({ status: filters.status === "unread" ? "all" : "unread" }),
              filters.status === "unread",
            )}
            {statButton(
              "Favorites",
              stats.favorites,
              "text-yellow-700 dark:text-yellow-400",
              () => onFilter({ favorites: !filters.favorites }),
              filters.favorites,
            )}
            {statButton(
              "Highlights",
              stats.highlighted,
              "text-purple-700 dark:text-purple-400",
              () => onFilter({ highlights: !filters.highlights }),
              filters.highlights,
            )}
            <div className="p-1 sm:p-2 hidden sm:block">
              <div className={`${numberClass} text-pink-700 dark:text-pink-400`}>{stats.highlights}</div>
              <div className="text-muted-foreground text-xs">Total Highlights</div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
