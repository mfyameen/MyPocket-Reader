"use client"

import Image from "next/image"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useTheme } from "next-themes"
import { Plus, RefreshCw, Upload } from "lucide-react"
import { AddArticleForm } from "@/components/library/add-article-form"
import { ArticleCard } from "@/components/library/article-card"
import { CacheMenu } from "@/components/library/cache-menu"
import { FilterBar } from "@/components/library/filter-bar"
import { ImportDialog } from "@/components/library/import-dialog"
import { Pagination } from "@/components/library/pagination"
import { StatsStrip, type Stats } from "@/components/library/stats-strip"
import { TagFilter } from "@/components/library/tag-filter"
import { UploadSection } from "@/components/library/upload-section"
import { ThemeToggle } from "@/components/theme-toggle"
import { Toaster, useToasts } from "@/components/toaster"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { NO_FILTERS, useFilteredArticles, type Filters } from "@/hooks/use-filtered-articles"
import { useLibrary } from "@/hooks/use-library"
import { buildExportZip, readImportFile, type ImportKind, type ImportResult } from "@/lib/import"
import { assertLibrarySize } from "@/lib/import-limits"
import {
  addMissingArticles,
  indexHighlights,
  mergeLibraries,
  removeArticle,
  restoreArticle,
  setHighlights,
} from "@/lib/library"
import type { Article, Highlight, Library } from "@/lib/types"

const NO_HIGHLIGHTS: Highlight[] = []

const countHighlights = ({ highlightData }: Library) =>
  highlightData.reduce((sum, item) => sum + item.highlights.length, 0)

export default function PocketImporter() {
  const isDark = useTheme().resolvedTheme === "dark"
  const { toasts, notify, dismiss } = useToasts()
  const { library, setLibrary, isLoading, cacheInfo, clear } = useLibrary(notify)
  const { articles, highlightData } = library

  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(25)

  const [showUploadSection, setShowUploadSection] = useState(true)
  const [showAddArticle, setShowAddArticle] = useState(false)
  const [showStats, setShowStats] = useState(true)
  // On phones the tag list would push the articles off the screen
  const [showTags, setShowTags] = useState(() => typeof window === "undefined" || window.innerWidth >= 640)

  const [importing, setImporting] = useState(false)
  // An import waiting for the user to choose between merging and replacing
  const [pendingImport, setPendingImport] = useState<ImportResult | null>(null)

  const listRef = useRef<HTMLDivElement>(null)

  // Imports take a while, so they read the library as it is when they finish
  const latestLibrary = useRef(library)
  useEffect(() => {
    latestLibrary.current = library
  }, [library])

  const updateFilters = useCallback((changes: Partial<Filters>) => {
    setFilters((current) => ({ ...current, ...changes }))
  }, [])

  const highlightsByUrl = useMemo(() => indexHighlights(highlightData), [highlightData])
  const { filteredArticles, availableTags, search } = useFilteredArticles(articles, highlightsByUrl, filters)

  const tagCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const { parsedTags } of articles) {
      for (const tag of parsedTags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
    }
    return new Map(Array.from(counts).sort(([a], [b]) => (a < b ? -1 : 1)))
  }, [articles])
  const allTags = useMemo(() => Array.from(tagCounts.keys()), [tagCounts])

  const stats = useMemo<Stats>(
    () => ({
      total: articles.length,
      read: articles.filter((article) => article.status === "read").length,
      unread: articles.filter((article) => article.status === "unread").length,
      favorites: articles.filter((article) => article.isFavorite).length,
      highlighted: highlightData.length,
      highlights: countHighlights({ articles, highlightData }),
    }),
    [articles, highlightData],
  )

  // --- Import and export ---

  const applyImport = ({ library: imported, errors }: ImportResult, replace: boolean) => {
    setPendingImport(null)
    const current = latestLibrary.current
    const startFresh = replace || current.articles.length === 0
    const next = startFresh ? addMissingArticles(imported) : mergeLibraries(current, imported)
    try {
      assertLibrarySize(next)
    } catch (error) {
      notify(error instanceof Error ? error.message : "This import is too large.", { type: "error" })
      return
    }
    setLibrary(next)

    const parts = []
    if (imported.articles.length > 0) parts.push(`${imported.articles.length.toLocaleString()} articles`)
    const highlightCount = countHighlights(imported)
    if (highlightCount > 0) parts.push(`${highlightCount.toLocaleString()} highlights`)
    const added = next.articles.length - current.articles.length
    const result = startFresh ? "" : ` New articles: ${added.toLocaleString()}.`
    if (parts.length > 0) notify(`Imported ${parts.join(" and ")}.${result}`)
    if (errors.length > 0) notify(`Some files couldn't be imported:\n${errors.join("\n")}`, { type: "error" })
  }

  const handleImport = async (kind: ImportKind, file: File) => {
    setImporting(true)
    try {
      const result = await readImportFile(kind, file)
      const { library: imported, errors } = result
      if (imported.articles.length === 0 && imported.highlightData.length === 0) {
        throw new Error(errors.length > 0 ? errors.join("\n") : "The file is empty.")
      }
      // Highlights on their own are always added, because nothing would be lost
      const hasOwnArticles = latestLibrary.current.articles.some((article) => !article.fromHighlights)
      if (hasOwnArticles && imported.articles.length > 0) setPendingImport(result)
      else applyImport(result, false)
    } catch (error) {
      notify(`Import failed: ${error instanceof Error ? error.message : "Unknown error"}`, { type: "error" })
    } finally {
      setImporting(false)
    }
  }

  const handleExport = async () => {
    try {
      const url = URL.createObjectURL(new Blob([await buildExportZip(library)], { type: "application/zip" }))
      const link = document.createElement("a")
      link.href = url
      link.download = `mypocket-reader-export-${new Date().toISOString().split("T")[0]}.zip`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error("Export failed:", error)
      notify("Export failed. Please try again.", { type: "error" })
    }
  }

  const handleClear = () => {
    clear()
    setFilters(NO_FILTERS)
    setCurrentPage(1)
    setShowAddArticle(false)
    setShowUploadSection(true)
  }

  // --- Editing. Articles are matched by identity, because two can share a URL. ---

  const updateArticle = useCallback(
    (article: Article, updated: Article) => {
      setLibrary((current) => ({
        ...current,
        articles: current.articles.map((item) => (item === article ? updated : item)),
      }))
    },
    [setLibrary],
  )

  const deleteArticle = useCallback(
    (article: Article) => {
      const index = articles.indexOf(article)
      const highlights = highlightsByUrl.get(article.url) ?? NO_HIGHLIGHTS
      setLibrary((current) => removeArticle(current, article))
      notify(`Deleted "${article.title || article.url}".`, {
        action: {
          label: "Undo",
          onClick: () => setLibrary((current) => restoreArticle(current, article, index, highlights)),
        },
      })
    },
    [articles, highlightsByUrl, notify, setLibrary],
  )

  const changeHighlights = useCallback(
    (article: Article, change: (highlights: Highlight[]) => Highlight[]) => {
      setLibrary((current) => {
        const existing = current.highlightData.find((item) => item.url === article.url)?.highlights ?? NO_HIGHLIGHTS
        return setHighlights(current, article, change(existing))
      })
    },
    [setLibrary],
  )

  const addHighlight = useCallback(
    (article: Article, quote: string) => {
      const highlight = { quote, created_at: Math.floor(Date.now() / 1000) }
      changeHighlights(article, (highlights) => [...highlights, highlight])
    },
    [changeHighlights],
  )

  const deleteHighlight = useCallback(
    (article: Article, highlight: Highlight) => {
      const index = (highlightsByUrl.get(article.url) ?? NO_HIGHLIGHTS).indexOf(highlight)
      changeHighlights(article, (highlights) => highlights.filter((item) => item !== highlight))
      notify("Highlight deleted.", {
        action: {
          label: "Undo",
          onClick: () =>
            changeHighlights(article, (highlights) => [
              ...highlights.slice(0, index),
              highlight,
              ...highlights.slice(index),
            ]),
        },
      })
    },
    [changeHighlights, highlightsByUrl, notify],
  )

  // --- Pagination ---

  const totalPages = Math.ceil(filteredArticles.length / itemsPerPage)
  // Deleting the last article on the last page can leave currentPage past the end
  const page = Math.max(1, Math.min(currentPage, totalPages))
  const startIndex = (page - 1) * itemsPerPage
  const pageArticles = filteredArticles.slice(startIndex, startIndex + itemsPerPage)

  // Return to the first page when filters change
  const filterKey = JSON.stringify([{ ...filters, search }, itemsPerPage])
  const [previousFilterKey, setPreviousFilterKey] = useState(filterKey)
  if (filterKey !== previousFilterKey) {
    setPreviousFilterKey(filterKey)
    setCurrentPage(1)
  }

  const goToPage = useCallback((target: number) => {
    setCurrentPage(target)
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }, [])

  // Hide the upload section once both kinds of data are there
  useEffect(() => {
    if (articles.length > 0 && highlightData.length > 0) {
      // Runs once per import; the user can still reopen the section afterwards
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShowUploadSection(false)
    }
  }, [articles.length, highlightData.length])

  // Arrow keys change the page
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Leave shortcuts such as Alt+Left (back) and keys meant for a control alone
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (document.activeElement?.closest("input, textarea, dialog, [role=listbox], [role=combobox]")) return

      if (event.key === "ArrowLeft" && page > 1) {
        event.preventDefault()
        goToPage(page - 1)
      } else if (event.key === "ArrowRight" && page < totalPages) {
        event.preventDefault()
        goToPage(page + 1)
      } else if (totalPages > 1 && (event.key === "Home" || event.key === "End")) {
        event.preventDefault()
        goToPage(event.key === "Home" ? 1 : totalPages)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [page, totalPages, goToPage])

  // Restore the page from the URL once, when articles first load. Doing it again
  // later would undo the reset to page 1 when a filter changes.
  const hasRestoredPage = useRef(false)
  useEffect(() => {
    if (totalPages === 0 || hasRestoredPage.current) return
    hasRestoredPage.current = true

    const target = Number.parseInt(new URLSearchParams(window.location.search).get("page") ?? "")
    if (target >= 1 && target <= totalPages) {
      // The URL is an external source that can only be read after mount
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCurrentPage(target)
    }
  }, [totalPages])

  // Keep the page in the URL
  useEffect(() => {
    if (articles.length === 0) return
    const url = new URL(window.location.href)
    if (page === 1) url.searchParams.delete("page")
    else url.searchParams.set("page", page.toString())
    window.history.replaceState({}, "", url.toString())
  }, [page, articles.length])

  if (isLoading) {
    return (
      <main className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4 text-muted-foreground" />
          <p className="text-muted-foreground">Loading your data...</p>
        </div>
      </main>
    )
  }

  const hasArticles = articles.length > 0
  // Two articles can share a URL, so number the repeats to keep keys unique
  const seenUrls = new Map<string, number>()

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto py-4 sm:py-8 px-4">
        <header className="mb-6 sm:mb-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Image src="/pocket-icon.jpg" alt="" width={40} height={40} className="rounded-lg" />
              <h1 className="text-2xl lg:text-4xl font-bold">MyPocket Reader</h1>
            </div>
            <p className="text-muted-foreground text-sm lg:text-base">
              RIP Pocket. Import and explore your articles and highlights.
            </p>
          </div>
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <ThemeToggle />
              {cacheInfo && (
                <CacheMenu
                  cacheInfo={cacheInfo}
                  hasArticles={hasArticles}
                  onUpload={() => setShowUploadSection(true)}
                  onExport={handleExport}
                  onClear={handleClear}
                />
              )}
            </div>

            {/* Deliberately hidden while the upload section is open */}
            {!showUploadSection && hasArticles && (
              <Button onClick={() => setShowAddArticle(true)} variant="outline" size="sm" className="bg-transparent">
                <Plus className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                <span className="text-xs sm:text-sm">Add Article</span>
              </Button>
            )}
          </div>
        </header>

        <main>
          {showUploadSection && (
            <UploadSection
              articleCount={articles.length}
              highlightedCount={highlightData.length}
              importing={importing}
              onImport={handleImport}
            />
          )}

          {showAddArticle && (
            <AddArticleForm
              tagCounts={tagCounts}
              isExistingUrl={(url) => articles.some((article) => article.url === url)}
              onAdd={(article) => {
                setLibrary((current) => ({ ...current, articles: [article, ...current.articles] }))
                setShowAddArticle(false)
              }}
              onCancel={() => setShowAddArticle(false)}
            />
          )}

          {hasArticles ? (
            <>
              <StatsStrip
                stats={stats}
                filters={filters}
                onFilter={updateFilters}
                onShowAll={() => setFilters((current) => ({ ...NO_FILTERS, sortBy: current.sortBy }))}
                open={showStats}
                onToggle={() => setShowStats(!showStats)}
              />

              <FilterBar
                filters={filters}
                onFilter={updateFilters}
                itemsPerPage={itemsPerPage}
                onItemsPerPage={setItemsPerPage}
                stats={stats}
                statsOpen={showStats}
                onToggleStats={() => setShowStats(!showStats)}
                tagsOpen={showTags}
                onToggleTags={() => setShowTags(!showTags)}
                resultsLabel={
                  filteredArticles.length === 0
                    ? "No results"
                    : `${startIndex + 1}-${startIndex + pageArticles.length} of ${filteredArticles.length}`
                }
              />

              {showTags && (
                <TagFilter
                  allTags={allTags}
                  availableTags={availableTags}
                  selectedTags={filters.tags}
                  onChange={(tags) => updateFilters({ tags })}
                />
              )}

              {/* Masonry layout */}
              <div
                ref={listRef}
                className="columns-1 md:columns-2 xl:columns-3 gap-4 sm:gap-6 space-y-4 sm:space-y-6 pb-20"
              >
                {pageArticles.map((article) => {
                  const repeat = seenUrls.get(article.url) ?? 0
                  seenUrls.set(article.url, repeat + 1)
                  return (
                    <ArticleCard
                      key={`${repeat}:${article.url || article.title}`}
                      article={article}
                      highlights={highlightsByUrl.get(article.url) ?? NO_HIGHLIGHTS}
                      isDark={isDark}
                      onUpdate={updateArticle}
                      onDelete={deleteArticle}
                      onAddHighlight={addHighlight}
                      onDeleteHighlight={deleteHighlight}
                    />
                  )
                })}
              </div>

              {filteredArticles.length === 0 && (
                <Card>
                  <CardContent className="pt-6 text-center">
                    <p className="text-muted-foreground">No articles match your search criteria.</p>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <Card>
              <CardContent className="pt-6 text-center">
                <Upload className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h2 className="text-lg font-semibold mb-2">Get Started</h2>
                <p className="text-muted-foreground">
                  Upload your Pocket export files to begin exploring your articles and highlights.
                </p>
              </CardContent>
            </Card>
          )}
        </main>

        <footer className="mt-12 sm:mt-16 pt-6 sm:pt-8 border-t border-border">
          <div className="text-center text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} MyPocket Reader. All rights reserved.
            <br />
            Open source and available on{" "}
            <a
              href="https://github.com/mfyameen/MyPocket-Reader"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-foreground transition-colors"
            >
              GitHub
            </a>
            . Made with AI by{" "}
            <a
              href="https://github.com/mfyameen"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-foreground transition-colors"
            >
              @mfyameen
            </a>
          </div>
        </footer>

        {totalPages > 1 && <Pagination currentPage={page} totalPages={totalPages} onPageChange={goToPage} />}
      </div>

      {pendingImport && (
        <ImportDialog
          currentCount={articles.length}
          newCount={pendingImport.library.articles.length}
          onMerge={() => applyImport(pendingImport, false)}
          onReplace={() => applyImport(pendingImport, true)}
          onCancel={() => setPendingImport(null)}
        />
      )}
      <Toaster toasts={toasts} dismiss={dismiss} />
    </div>
  )
}
