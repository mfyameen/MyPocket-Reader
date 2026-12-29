import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"

interface PaginationProps {
  currentPage: number
  totalPages: number
  onPageChange: (page: number) => void
}

export function Pagination({ currentPage, totalPages, onPageChange }: PaginationProps) {
  // First, last and the pages around the current one
  const pages = Array.from(new Set([1, currentPage - 1, currentPage, currentPage + 1, totalPages])).filter(
    (page) => page >= 1 && page <= totalPages,
  )
  const buttonClass = "h-7 w-7 sm:h-8 sm:w-8 p-0"

  return (
    <nav
      aria-label="Pagination"
      className="fixed bottom-4 left-1/2 transform -translate-x-1/2 z-20 max-w-[calc(100vw-2rem)]"
    >
      <div className="bg-background/95 backdrop-blur-sm border border-border rounded-lg shadow-lg px-2 sm:px-3 py-1.5 sm:py-2">
        <div className="flex items-center justify-center gap-1 sm:gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
            className={buttonClass}
            aria-label="Previous page"
          >
            <ChevronLeft className="h-3 w-3 sm:h-4 sm:w-4" />
          </Button>

          {/* Mobile shows only the current page */}
          {pages.map((page, index) => {
            const isCurrent = page === currentPage
            const hasGap = index > 0 && page - (pages.at(index - 1) ?? page) > 1
            return (
              <span key={page} className={isCurrent ? "contents" : "hidden sm:contents"}>
                {hasGap && <span className="hidden sm:inline px-1 text-muted-foreground text-xs">…</span>}
                <Button
                  variant={isCurrent ? "default" : "ghost"}
                  size="sm"
                  onClick={() => onPageChange(page)}
                  className={`${buttonClass} text-xs sm:text-sm`}
                  aria-label={`Go to page ${page}`}
                  aria-current={isCurrent ? "page" : undefined}
                >
                  {page}
                </Button>
              </span>
            )
          })}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className={buttonClass}
            aria-label="Next page"
          >
            <ChevronRight className="h-3 w-3 sm:h-4 sm:w-4" />
          </Button>

          <div className="flex items-center ml-1 sm:ml-2 pl-1 sm:pl-2 border-l text-xs text-muted-foreground">
            <span className="sm:hidden">
              {currentPage}/{totalPages}
            </span>
            <span className="hidden sm:inline">
              Page {currentPage} of {totalPages}
            </span>
          </div>
        </div>
      </div>
    </nav>
  )
}
