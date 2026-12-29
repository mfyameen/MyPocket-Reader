import { memo, useState } from "react"
import Image from "next/image"
import {
  BookCheck,
  BookOpen,
  Calendar,
  Check,
  Edit3,
  HighlighterIcon as HighlightIcon,
  Plus,
  Star,
  Tag,
  Trash2,
  X,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { withTags } from "@/lib/library"
import { sanitizeHighlight, sanitizeString } from "@/lib/sanitize"
import type { Article, Highlight } from "@/lib/types"

interface ArticleCardProps {
  article: Article
  highlights: Highlight[]
  isDark: boolean
  onUpdate: (article: Article, updated: Article) => void
  onDelete: (article: Article) => void
  onAddHighlight: (article: Article, quote: string) => void
  onDeleteHighlight: (article: Article, highlight: Highlight) => void
}

// Shown on hover or keyboard focus, and always on touch screens, which have no hover
const revealClass =
  "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity"

const formatDate = (timestamp: number) =>
  timestamp > 0
    ? new Date(timestamp * 1000).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
    : "Unknown date"

export const ArticleCard = memo(function ArticleCard({
  article,
  highlights,
  isDark,
  onUpdate,
  onDelete,
  onAddHighlight,
  onDeleteHighlight,
}: ArticleCardProps) {
  // The text being edited, or null when not editing
  const [titleDraft, setTitleDraft] = useState<string | null>(null)
  const [highlightDraft, setHighlightDraft] = useState<string | null>(null)

  const name = article.title || article.url
  const isRead = article.status === "read"

  const saveTitle = () => {
    const title = sanitizeString(titleDraft?.trim() ?? "")
    if (title) onUpdate(article, { ...article, title })
    setTitleDraft(null)
  }

  const saveHighlight = () => {
    const quote = sanitizeHighlight(highlightDraft?.trim() ?? "")
    if (quote) onAddHighlight(article, quote)
    setHighlightDraft(null)
  }

  return (
    <Card className="group break-inside-avoid mb-4 sm:mb-6 hover:shadow-md transition-shadow">
      <CardContent className="p-4">
        <article aria-label={name} className="space-y-3">
          <div className="space-y-2">
            <div className="flex items-start gap-2">
              {article.isFavorite && (
                <Star
                  role="img"
                  aria-label="Favorite"
                  className="h-4 w-4 text-yellow-500 fill-current flex-shrink-0 mt-0.5"
                />
              )}
              <div className="flex-1 min-w-0">
                {titleDraft !== null ? (
                  <div className="space-y-2">
                    <Input
                      aria-label="Article title"
                      value={titleDraft}
                      onChange={(event) => setTitleDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") saveTitle()
                        else if (event.key === "Escape") setTitleDraft(null)
                      }}
                      className="text-sm"
                      autoFocus
                    />
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" onClick={saveTitle} className="h-7 px-2 text-xs">
                        <Check className="h-3 w-3 mr-1" />
                        Save
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setTitleDraft(null)} className="h-7 px-2 text-xs">
                        <X className="h-3 w-3 mr-1" />
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-sm leading-tight hover:text-primary transition-colors cursor-pointer block break-words line-clamp-3"
                    title={`Click to open ${article.url}`}
                  >
                    {name}
                  </a>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 flex-shrink-0 text-muted-foreground hover:text-foreground"
                asChild
              >
                <a
                  href={`https://web.archive.org/web/${article.url}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open on Wayback Machine"
                >
                  <Image
                    src={isDark ? "/internet-archive-inverted.png" : "/internet-archive.svg"}
                    alt="Wayback Machine"
                    width={12}
                    height={12}
                    className="h-3 w-3"
                  />
                </a>
              </Button>
            </div>

            {/* Meta information */}
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                <span>{formatDate(article.time_added)}</span>
              </div>
              <div className="flex items-center gap-1">
                <Badge variant={isRead ? "default" : "secondary"} className="text-xs h-4 px-1.5">
                  {article.status}
                </Badge>
                {highlights.length > 0 && (
                  <Badge variant="outline" className="text-purple-700 dark:text-purple-400 text-xs h-4 px-1.5">
                    {highlights.length}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Tags */}
          {article.parsedTags.length > 0 && (
            <div className="flex items-center gap-1 flex-wrap">
              <Tag className="h-3 w-3 text-muted-foreground flex-shrink-0" />
              <div className="flex flex-wrap gap-1">
                {article.parsedTags.slice(0, 3).map((tag, index) => (
                  <Badge key={index} variant="outline" className="text-xs h-4 px-1.5">
                    {tag}
                  </Badge>
                ))}
                {article.parsedTags.length > 3 && (
                  <Badge variant="outline" className="text-xs h-4 px-1.5 text-muted-foreground">
                    +{article.parsedTags.length - 3}
                  </Badge>
                )}
              </div>
            </div>
          )}

          {/* Highlights */}
          {highlights.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1 text-xs font-medium">
                <HighlightIcon className="h-3 w-3" />
                <span>Highlights ({highlights.length})</span>
              </div>
              {highlights.map((highlight, index) => (
                <div key={index} className="bg-muted/30 p-3 rounded text-xs border-l-2 border-primary/30">
                  <p className="italic mb-2 leading-relaxed break-words">&quot;{highlight.quote}&quot;</p>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>{formatDate(highlight.created_at)}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onDeleteHighlight(article, highlight)}
                      className={`h-6 w-6 p-0 ${revealClass}`}
                      title="Delete highlight"
                      aria-label="Delete highlight"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* New highlight input */}
          {highlightDraft !== null && (
            <div className="space-y-2 p-2 bg-muted/20 rounded border-2 border-dashed border-muted-foreground/30">
              <textarea
                aria-label="New highlight"
                value={highlightDraft}
                onChange={(event) => setHighlightDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) saveHighlight()
                  else if (event.key === "Escape") setHighlightDraft(null)
                }}
                placeholder="Enter highlight text..."
                className="w-full min-h-[60px] p-2 text-xs bg-background border border-input rounded resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                autoFocus
              />
              <div className="flex justify-between items-center">
                <p className="text-xs text-muted-foreground">Ctrl+Enter to save</p>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={saveHighlight}
                    disabled={!highlightDraft.trim()}
                    className="h-6 px-2 text-xs"
                  >
                    <Check className="h-3 w-3 mr-1" />
                    Save
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setHighlightDraft(null)} className="h-6 px-2 text-xs">
                    <X className="h-3 w-3 mr-1" />
                    Cancel
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center gap-1 -mx-1.5 -mb-1.5">
            <CardAction
              label={isRead ? "Mark as unread" : "Mark as read"}
              onClick={() => onUpdate(article, { ...article, status: isRead ? "unread" : "read" })}
            >
              {isRead ? <BookOpen /> : <BookCheck />}
            </CardAction>
            <CardAction
              label={article.isFavorite ? "Remove from favorites" : "Add to favorites"}
              onClick={() => onUpdate(article, withTags(article, article.parsedTags, !article.isFavorite))}
            >
              <Star className={article.isFavorite ? "text-yellow-500 fill-current" : ""} />
            </CardAction>
            <CardAction label="Edit title" onClick={() => setTitleDraft(name)}>
              <Edit3 />
            </CardAction>
            <CardAction label="Add highlight" onClick={() => setHighlightDraft("")}>
              <Plus />
            </CardAction>
            <CardAction label="Delete article" className="ml-auto" onClick={() => onDelete(article)}>
              <Trash2 />
            </CardAction>
          </div>
        </article>
      </CardContent>
    </Card>
  )
})

interface CardActionProps {
  label: string
  onClick: () => void
  className?: string
  children: React.ReactNode
}

function CardAction({ label, onClick, className = "", children }: CardActionProps) {
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`h-7 w-7 p-0 text-muted-foreground hover:text-foreground [&_svg]:size-3.5 ${className}`}
    >
      {children}
    </Button>
  )
}
