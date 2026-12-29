import { useState, type ChangeEvent } from "react"
import { Check, FileText, HighlighterIcon as HighlightIcon, Loader2, Upload } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import type { ImportKind } from "@/lib/import"

interface UploadSectionProps {
  articleCount: number
  highlightedCount: number
  importing: boolean
  onImport: (kind: ImportKind, file: File) => void
}

function LoadedCount({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-sm text-green-700 dark:text-green-400 flex items-center gap-2">
      <Check className="h-4 w-4" />
      {children}
    </p>
  )
}

export function UploadSection({ articleCount, highlightedCount, importing, onImport }: UploadSectionProps) {
  const [mode, setMode] = useState<"zip" | "individual">("zip")

  const handleChange = (kind: ImportKind) => (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    onImport(kind, file)
    event.target.value = "" // Lets the same file be chosen again
  }

  const modeButton = (value: typeof mode, label: string) => (
    <button
      type="button"
      onClick={() => setMode(value)}
      aria-pressed={mode === value}
      className={`px-3 py-1 rounded-md transition-colors ${
        mode === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {label}
    </button>
  )

  const loadedArticles = articleCount > 0 && <LoadedCount>Loaded {articleCount} articles</LoadedCount>
  const loadedHighlights = highlightedCount > 0 && (
    <LoadedCount>Loaded highlights for {highlightedCount} articles</LoadedCount>
  )
  const progress = importing && (
    <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" />
      Importing...
    </div>
  )

  return (
    <section aria-label="Import" className="space-y-4 sm:space-y-6 mb-6 sm:mb-8">
      <div className="flex items-center justify-center">
        <div className="flex items-center gap-4 text-sm">
          {modeButton("zip", "ZIP Upload")}
          <span className="text-muted-foreground" aria-hidden="true">
            |
          </span>
          {modeButton("individual", "Upload Individually")}
        </div>
      </div>

      {mode === "zip" ? (
        <Card className="border-2 border-dashed border-primary/20 bg-primary/5">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Upload className="h-5 w-5" />
              Import from ZIP File
            </CardTitle>
            <CardDescription className="text-sm text-foreground/80">
              Upload your Pocket export ZIP. We&apos;ll find and import every articles (CSV) and highlights (JSON) file
              in it.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Input
                id="zip-upload"
                type="file"
                accept=".zip"
                aria-label="Pocket export ZIP"
                onChange={handleChange("zip")}
                disabled={importing}
                className="cursor-pointer"
              />
              {progress}
              {(loadedArticles || loadedHighlights) && (
                <div className="space-y-2">
                  {loadedArticles}
                  {loadedHighlights}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid md:grid-cols-2 gap-4 sm:gap-6">
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-lg">
                <FileText className="h-5 w-5" />
                Upload Articles CSV
              </CardTitle>
              <CardDescription className="text-sm">Upload your Pocket articles export file</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Input
                  id="csv-upload"
                  type="file"
                  accept=".csv"
                  aria-label="Articles CSV"
                  onChange={handleChange("csv")}
                  disabled={importing}
                />
                {loadedArticles}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center gap-2 text-lg">
                <HighlightIcon className="h-5 w-5" />
                Upload Highlights JSON
              </CardTitle>
              <CardDescription className="text-sm">Upload your Pocket highlights export file (optional)</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Input
                  id="json-upload"
                  type="file"
                  accept=".json"
                  aria-label="Highlights JSON"
                  onChange={handleChange("json")}
                  disabled={importing}
                />
                {loadedHighlights}
              </div>
            </CardContent>
          </Card>
          {progress}
        </div>
      )}
    </section>
  )
}
