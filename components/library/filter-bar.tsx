import type { ReactNode } from "react"
import { BarChart3, Check, Filter, HighlighterIcon as HighlightIcon, Search, Star, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { Filters, SortBy } from "@/hooks/use-filtered-articles"
import type { Stats } from "./stats-strip"

const ITEMS_PER_PAGE_OPTIONS = [10, 25, 50, 100]

interface FilterBarProps {
  filters: Filters
  onFilter: (changes: Partial<Filters>) => void
  itemsPerPage: number
  onItemsPerPage: (count: number) => void
  stats: Stats
  statsOpen: boolean
  onToggleStats: () => void
  tagsOpen: boolean
  onToggleTags: () => void
  resultsLabel: string
}

export function FilterBar({
  filters,
  onFilter,
  itemsPerPage,
  onItemsPerPage,
  stats,
  statsOpen,
  onToggleStats,
  tagsOpen,
  onToggleTags,
  resultsLabel,
}: FilterBarProps) {
  const buttonClass = "h-7 sm:h-8 px-2 sm:px-3 text-xs sm:text-sm"
  const filterButton = (label: string, icon: ReactNode, active: boolean, changes: Partial<Filters>) => (
    <Button
      variant={active ? "default" : "outline"}
      size="sm"
      onClick={() => onFilter(changes)}
      aria-label={label}
      aria-pressed={active}
      className={buttonClass}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </Button>
  )
  const { tags, status } = filters

  return (
    <div className="sticky top-0 z-10 bg-background/95 backdrop-blur-sm border-b mb-4">
      <div className="py-2 sm:py-3">
        <div className="flex gap-2 mb-2 sm:mb-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search..."
              aria-label="Search articles and highlights"
              value={filters.search}
              onChange={(event) => onFilter({ search: event.target.value })}
              className="pl-10 h-8 sm:h-9 text-sm"
            />
          </div>

          <Select value={filters.sortBy} onValueChange={(value: SortBy) => onFilter({ sortBy: value })}>
            <SelectTrigger aria-label="Sort by" className="w-24 sm:w-32 h-8 sm:h-9 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">Default</SelectItem>
              <SelectItem value="newest">Newest</SelectItem>
              <SelectItem value="oldest">Oldest</SelectItem>
              <SelectItem value="title-asc">Title A-Z</SelectItem>
              <SelectItem value="title-desc">Title Z-A</SelectItem>
            </SelectContent>
          </Select>

          <Select value={itemsPerPage.toString()} onValueChange={(value) => onItemsPerPage(Number(value))}>
            <SelectTrigger aria-label="Articles per page" className="w-16 px-2 sm:px-3 h-8 sm:h-9 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ITEMS_PER_PAGE_OPTIONS.map((option) => (
                <SelectItem key={option} value={option.toString()}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 sm:gap-2">
            {filterButton("Favorites", <Star className="h-3 w-3 sm:mr-1" />, filters.favorites, {
              favorites: !filters.favorites,
            })}
            {filterButton("Highlights", <HighlightIcon className="h-3 w-3 sm:mr-1" />, filters.highlights, {
              highlights: !filters.highlights,
            })}
            {filterButton("Read", <Check className="h-3 w-3 sm:mr-1" />, status === "read", {
              status: status === "read" ? "all" : "read",
            })}
            {filterButton("Unread", <X className="h-3 w-3 sm:mr-1" />, status === "unread", {
              status: status === "unread" ? "all" : "unread",
            })}

            {/* Stats toggle button - mobile only */}
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleStats}
              className={`${buttonClass} sm:hidden`}
              aria-label={statsOpen ? "Hide statistics" : "Show statistics"}
              aria-expanded={statsOpen}
            >
              <BarChart3 className="h-3 w-3" />
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleTags}
              className={buttonClass}
              aria-label={tagsOpen ? "Hide tags" : "Show tags"}
              aria-expanded={tagsOpen}
            >
              <Filter className="h-3 w-3 sm:mr-1" />
              <span className="hidden sm:inline">{tagsOpen ? "Hide tags" : "Show tags"}</span>
            </Button>
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {/* Mini stats when collapsed - mobile only */}
            {!statsOpen && (
              <div className="flex items-center gap-2 sm:hidden">
                <span className="text-blue-700 dark:text-blue-400 font-medium">{stats.total}</span>
                <span>/</span>
                <span className="text-yellow-700 dark:text-yellow-400">{stats.favorites}⭐</span>
              </div>
            )}

            {tags.length > 0 && (
              <div className="hidden sm:flex items-center gap-1">
                <Badge variant="secondary" className="text-xs h-5">
                  {tags[0]}
                  <button
                    type="button"
                    onClick={() => onFilter({ tags: tags.slice(1) })}
                    aria-label={`Remove tag filter ${tags[0]}`}
                    className="ml-1 hover:bg-white/20 dark:hover:bg-black/20 rounded-full"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
                {tags.length > 1 && (
                  <Badge variant="secondary" className="text-xs h-5">
                    +{tags.length - 1}
                  </Badge>
                )}
              </div>
            )}
            <div role="status" className="whitespace-nowrap">
              {resultsLabel}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
