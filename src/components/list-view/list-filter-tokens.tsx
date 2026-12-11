import { XIcon } from "lucide-react"
import { useState } from "react"

import { TextStep, ValuesStep } from "~/components/list-view/list-filter-menu"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "~/components/ui/popover"
import {
  filterSummary,
  type ListField,
  type ListFilter,
  opChoices,
  opLabel,
} from "~/lib/list-view/engine"
import { cn } from "~/lib/utils"

import type { ListViewApi } from "~/hooks/use-list-view"

// One token per active filter, under the header: field, operator menu,
// values popover and a remove button.
export function ListFilterTokens<T>({
  api,
  className,
}: {
  api: ListViewApi<T>
  // Placement only, such as a section without the row's border and padding.
  className?: string
}) {
  const tokens = api.state.filters.flatMap((filter) => {
    const field = api.config.fields.find((f) => f.key === filter.field)
    return field ? [{ field, filter }] : []
  })
  if (tokens.length === 0) return null

  return (
    <div
      className={cn(
        "bg-background flex flex-wrap items-center gap-2 border-b px-4 py-2",
        className,
      )}
    >
      {tokens.map(({ field, filter }) => (
        <FilterToken key={field.key} api={api} field={field} filter={filter} />
      ))}
      {tokens.length > 1 && (
        <button
          type="button"
          onClick={api.clearFilters}
          className="text-muted-foreground hover:bg-secondary hover:text-foreground h-7 rounded-md px-2 text-xs"
        >
          clear
        </button>
      )}
    </div>
  )
}

const part =
  "hover:bg-secondary hover:text-foreground aria-expanded:bg-secondary aria-expanded:text-foreground flex items-center px-2 whitespace-nowrap outline-none focus-visible:bg-secondary"

function FilterToken<T>({
  api,
  field,
  filter,
}: {
  api: ListViewApi<T>
  field: ListField<T>
  filter: ListFilter
}) {
  const [open, setOpen] = useState(false)
  const count = filter.values.length

  return (
    <div className="bg-card flex h-7 items-stretch divide-x overflow-hidden rounded-md border text-xs">
      <span className="text-muted-foreground flex items-center px-2 whitespace-nowrap">
        {field.name}
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger className={`text-muted-foreground ${part}`}>
          {opLabel(field.kind, filter.op, count)}
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup
            value={filter.op}
            onValueChange={(op) => api.setOp(field.key, op)}
          >
            {opChoices(field.kind, count).map((choice) => (
              <DropdownMenuRadioItem
                key={choice.op}
                value={choice.op}
                closeOnClick
              >
                {choice.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger className={`max-w-64 ${part}`}>
          <span className="truncate">{filterSummary(field, filter)}</span>
        </PopoverTrigger>
        <PopoverContent align="start" menu>
          {field.kind === "text" ? (
            <TextStep api={api} field={field} onDone={() => setOpen(false)} />
          ) : (
            <ValuesStep api={api} field={field} />
          )}
        </PopoverContent>
      </Popover>
      <button
        type="button"
        aria-label={`remove ${field.name} filter`}
        onClick={() => api.removeFilter(field.key)}
        className={`text-muted-foreground ${part}`}
      >
        <XIcon className="size-3" />
      </button>
    </div>
  )
}
