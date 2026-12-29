import { X } from "lucide-react"
import { badgeVariants } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"

interface TagFilterProps {
  allTags: string[]
  /** Tags that still match something when combined with the current filters */
  availableTags: Set<string>
  selectedTags: string[]
  onChange: (tags: string[]) => void
}

export function TagFilter({ allTags, availableTags, selectedTags, onChange }: TagFilterProps) {
  const selected = new Set(selectedTags)
  const remove = (tag: string) => onChange(selectedTags.filter((item) => item !== tag))

  return (
    <Card className="mb-4">
      <CardContent className="py-4">
        <h2 id="tag-filter-heading" className="text-sm font-medium mb-3">
          Filter by Tags
        </h2>
        <div role="group" aria-labelledby="tag-filter-heading" className="space-y-3">
          {selectedTags.length > 0 && (
            <div className="bg-primary/5 p-3 rounded-lg">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="text-xs font-medium text-muted-foreground">Selected Tags:</span>
                {selectedTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => remove(tag)}
                    aria-label={`Remove tag filter ${tag}`}
                    className={cn(badgeVariants({ variant: "default" }), "gap-1")}
                  >
                    {tag}
                    <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
              <Button variant="ghost" size="sm" onClick={() => onChange([])} className="text-xs h-7">
                Clear All Tags
              </Button>
            </div>
          )}
          <div className="bg-muted/30 p-3 rounded-lg max-h-32 overflow-y-auto">
            <div className="flex flex-wrap gap-2">
              {allTags.map((tag) => {
                const isSelected = selected.has(tag)
                const isDisabled = !isSelected && !availableTags.has(tag)
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={isDisabled}
                    onClick={() => (isSelected ? remove(tag) : onChange([...selectedTags, tag]))}
                    title={isDisabled ? "This tag cannot be combined with current filters" : undefined}
                    className={cn(
                      badgeVariants({ variant: isSelected ? "default" : "outline" }),
                      isDisabled ? "opacity-40 cursor-not-allowed" : !isSelected && "hover:bg-accent",
                    )}
                  >
                    {tag}
                  </button>
                )
              })}
            </div>
            {allTags.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-2">No tags available</p>
            )}
          </div>
          {selectedTags.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Disabled tags cannot be combined with your current selection
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
