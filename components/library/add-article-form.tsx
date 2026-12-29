import { useState, type KeyboardEvent } from "react"
import { Check, Plus, Star, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { parseTagsAndFavorites, splitTags, withTags } from "@/lib/library"
import { sanitizeString, sanitizeUrl } from "@/lib/sanitize"
import type { Article } from "@/lib/types"

interface AddArticleFormProps {
  tagCounts: Map<string, number>
  isExistingUrl: (url: string) => boolean
  onAdd: (article: Article) => void
  onCancel: () => void
}

export function AddArticleForm({ tagCounts, isExistingUrl, onAdd, onCancel }: AddArticleFormProps) {
  const [url, setUrl] = useState("")
  const [title, setTitle] = useState("")
  const [tags, setTags] = useState<string[]>([])
  const [isFavorite, setIsFavorite] = useState(false)
  const [error, setError] = useState("")

  const [tagInput, setTagInput] = useState("")
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(-1)

  const query = tagInput.toLowerCase().trim()
  const suggestions = query
    ? Array.from(tagCounts.keys())
        .filter((tag) => tag.toLowerCase().includes(query) && !tags.includes(tag))
        .slice(0, 8)
    : []

  const addTag = (text: string) => {
    setTags((current) => Array.from(new Set([...current, ...splitTags(text)])))
    setTagInput("")
    setShowSuggestions(false)
    setSelectedIndex(-1)
  }

  const handleTagKeyDown = (event: KeyboardEvent) => {
    const selected = selectedIndex >= 0 ? suggestions.at(selectedIndex) : undefined
    if (event.key === "ArrowDown") {
      event.preventDefault()
      setSelectedIndex((index) => Math.min(index + 1, suggestions.length - 1))
      setShowSuggestions(true)
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      setSelectedIndex((index) => Math.max(index - 1, -1))
    } else if (event.key === "Escape") {
      setShowSuggestions(false)
      setSelectedIndex(-1)
    } else if (event.key === "Enter" || event.key === "|") {
      event.preventDefault()
      const text = event.key === "Enter" && selected ? selected : tagInput
      if (text.trim()) addTag(text)
    } else if (event.key === "Tab" && tagInput.trim()) {
      // Only when there is text, so Tab can still leave the field
      event.preventDefault()
      addTag(tagInput)
    }
  }

  const save = () => {
    // SECURITY: Apply the same rules as imported articles (http/https only, no HTML)
    const safeUrl = sanitizeUrl(url.trim())
    if (!safeUrl) {
      setError("Please enter a valid URL starting with http:// or https://.")
      return
    }
    if (isExistingUrl(safeUrl)) {
      setError("An article with this URL already exists.")
      return
    }
    // Include a tag that was typed but not yet confirmed
    const parsed = parseTagsAndFavorites(sanitizeString([...tags, tagInput].join("|")))
    const article: Article = {
      title: sanitizeString(title.trim()) || safeUrl,
      url: safeUrl,
      time_added: Math.floor(Date.now() / 1000),
      tags: "",
      status: "unread",
      isFavorite: false,
      parsedTags: [],
    }
    onAdd(withTags(article, Array.from(new Set(parsed.tags)), isFavorite || parsed.isFavorite))
  }

  return (
    <Card className="mb-6 sm:mb-8 border-2 border-dashed border-green-200 dark:border-green-800 bg-green-50/50 dark:bg-green-950/20">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Plus className="h-5 w-5" />
          Add New Article
        </CardTitle>
        <CardDescription className="text-sm">Add a new article to your collection manually</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div>
            <Label htmlFor="new-article-url" className="text-sm font-medium mb-2 block">
              URL <span className="text-red-700 dark:text-red-400">*</span>
            </Label>
            <Input
              id="new-article-url"
              type="url"
              placeholder="https://example.com/article"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value)
                setError("")
              }}
              aria-invalid={error !== ""}
              aria-describedby={error ? "new-article-error" : undefined}
              className="h-10"
            />
            {error && (
              <p id="new-article-error" role="alert" className="mt-1 text-sm text-red-700 dark:text-red-400">
                {error}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="new-article-title" className="text-sm font-medium mb-2 block">
              Title{" "}
              <span className="text-xs text-muted-foreground">(optional - the URL is used if empty)</span>
            </Label>
            <Input
              id="new-article-title"
              type="text"
              placeholder="Article title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className="h-10"
            />
          </div>

          <div>
            <Label htmlFor="new-article-tags" className="text-sm font-medium mb-2 block">
              Tags <span className="text-xs text-muted-foreground">(type to see suggestions)</span>
            </Label>

            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1 mb-2 p-2 bg-muted/30 rounded-md">
                {tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="flex items-center gap-1 text-xs">
                    {tag}
                    <button
                      type="button"
                      onClick={() => setTags((current) => current.filter((item) => item !== tag))}
                      aria-label={`Remove tag ${tag}`}
                      className="ml-1 hover:bg-white/20 dark:hover:bg-black/20 rounded-full p-0.5"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            <div className="relative">
              <Input
                id="new-article-tags"
                type="text"
                autoComplete="off"
                placeholder={tags.length > 0 ? "Add another tag..." : "Start typing to see suggestions..."}
                value={tagInput}
                onChange={(event) => {
                  setTagInput(event.target.value)
                  setShowSuggestions(true)
                  setSelectedIndex(-1)
                }}
                onKeyDown={handleTagKeyDown}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => {
                  setShowSuggestions(false)
                  setSelectedIndex(-1)
                }}
                className="h-10"
              />

              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-background border border-border rounded-md shadow-lg z-50 max-h-48 overflow-y-auto">
                  {suggestions.map((tag, index) => (
                    <button
                      key={tag}
                      type="button"
                      tabIndex={-1}
                      onMouseDown={(event) => event.preventDefault()} // Keep focus in the input
                      onClick={() => addTag(tag)}
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-muted/50 transition-colors ${
                        index === selectedIndex ? "bg-muted" : ""
                      }`}
                    >
                      <span className="flex items-center justify-between">
                        <span>{tag}</span>
                        <Badge variant="outline" className="text-xs">
                          {tagCounts.get(tag)}
                        </Badge>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <p className="text-xs text-muted-foreground mt-1">
              Press Enter, Tab, or | to add a tag. Use arrow keys to navigate suggestions.
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <Checkbox
              id="new-article-favorite"
              checked={isFavorite}
              onCheckedChange={(checked) => setIsFavorite(checked === true)}
            />
            <Label
              htmlFor="new-article-favorite"
              className="flex items-center gap-2 text-sm font-normal cursor-pointer"
            >
              <Star className="h-4 w-4 text-yellow-500" />
              Mark as Favorite
            </Label>
          </div>

          <div className="flex gap-2 pt-2">
            <Button onClick={save} disabled={!url.trim()} className="flex-1 sm:flex-none">
              <Check className="h-4 w-4 mr-2" />
              Add Article
            </Button>
            <Button onClick={onCancel} variant="outline" className="flex-1 sm:flex-none bg-transparent">
              <X className="h-4 w-4 mr-2" />
              Cancel
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
