import { CheckIcon, ChevronRightIcon, ListFilterIcon } from "lucide-react"
import { type ReactElement, useState } from "react"

import { Button } from "~/components/ui/button"
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "~/components/ui/command"
import { Kbd } from "~/components/ui/kbd"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "~/components/ui/popover"
import {
  type ListField,
  opLabel,
  searchValues,
  valueCounts,
} from "~/lib/list-view/engine"

import type { ListViewApi } from "~/hooks/use-list-view"

type Step = { kind: "fields" } | { kind: "values" | "text"; field: string }

// A field's value list shows a search box once it has more values than this.
const SEARCH_AFTER = 8

// The filter button in the header. Its menu has three steps, as in Linear:
// pick a field (or type to jump to a value), then tick values with counts,
// or type text for a text field.
export function ListFilterButton<T>({
  api,
  size = "icon-sm",
}: {
  api: ListViewApi<T>
  size?: "icon-sm" | "icon"
}) {
  // A list with one field that has values opens straight on its values.
  const [only, ...rest] = api.config.fields
  const first: Step =
    only && rest.length === 0 && only.kind !== "text"
      ? { kind: "values", field: only.key }
      : { kind: "fields" }
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<Step>(first)
  const [query, setQuery] = useState("")

  const onOpenChange = (next: boolean) => {
    setOpen(next)
    if (!next) {
      setStep(first)
      setQuery("")
    }
  }
  const back =
    first.kind === "fields" ? () => setStep({ kind: "fields" }) : undefined
  const close = () => onOpenChange(false)
  const field =
    step.kind === "fields"
      ? undefined
      : api.config.fields.find((f) => f.key === step.field)

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size={size}
            aria-label="filter"
            title="filter (F)"
            data-list-filter-trigger=""
            className="relative"
          />
        }
      >
        <ListFilterIcon />
        {api.state.filters.length > 0 && (
          <span className="bg-foreground absolute -top-0.5 -right-0.5 size-2 rounded-full" />
        )}
      </PopoverTrigger>
      <PopoverContent align="end" menu>
        {field && step.kind === "values" ? (
          <ValuesStep api={api} field={field} onBack={back} />
        ) : field && step.kind === "text" ? (
          <TextStep
            api={api}
            field={field}
            initial={query}
            onDone={close}
            onBack={() => setStep({ kind: "fields" })}
          />
        ) : (
          <FieldsStep
            api={api}
            query={query}
            onQueryChange={setQuery}
            onPick={(next) => {
              if (next.kind === "values") setQuery("")
              setStep(next)
            }}
            onDone={close}
          />
        )}
      </PopoverContent>
    </Popover>
  )
}

function FieldsStep<T>({
  api,
  query,
  onQueryChange,
  onPick,
  onDone,
}: {
  api: ListViewApi<T>
  query: string
  onQueryChange: (query: string) => void
  onPick: (step: Step) => void
  onDone: () => void
}) {
  const q = query.trim().toLowerCase()
  const textField = api.config.fields.find((f) => f.kind === "text")
  const fields = api.config.fields.filter(
    (f) => !q || f.name.toLowerCase().includes(q),
  )
  const hits = searchValues(api.config, api.base, q)

  return (
    <Command shouldFilter={false}>
      <CommandInput
        autoFocus
        placeholder="filter by…"
        value={query}
        onValueChange={onQueryChange}
      />
      <CommandList className="max-h-80">
        {q && textField && (
          <>
            <CommandGroup>
              <CommandItem
                value={`text:${textField.key}`}
                onSelect={() => {
                  api.setText(textField.key, query.trim())
                  onDone()
                }}
              >
                <span className="truncate">
                  {textField.name} contains &quot;{query.trim()}&quot;
                </span>
              </CommandItem>
            </CommandGroup>
            <CommandSeparator />
          </>
        )}
        {fields.length > 0 && (
          <CommandGroup>
            {fields.map((f) => (
              <CommandItem
                key={f.key}
                value={`field:${f.key}`}
                onSelect={() =>
                  onPick({
                    kind: f.kind === "text" ? "text" : "values",
                    field: f.key,
                  })
                }
              >
                <span className="flex-1 truncate">{f.name}</span>
                <ChevronRightIcon className="text-muted-foreground" />
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {hits.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup>
              {hits.map((hit) => (
                <CommandItem
                  key={`${hit.field.key}:${hit.value}`}
                  value={`value:${hit.field.key}:${hit.value}`}
                  onSelect={() => {
                    api.toggleValue(hit.field.key, hit.value)
                    onDone()
                  }}
                >
                  <span className="truncate">
                    <span className="text-muted-foreground">
                      {hit.field.name}:
                    </span>{" "}
                    {hit.label}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
        {!q && (
          <p className="text-muted-foreground flex items-center gap-2 px-3 pt-1 pb-2 text-xs">
            type to search fields and values
            <Kbd className="ml-auto">F</Kbd>
          </p>
        )}
        {q && fields.length === 0 && hits.length === 0 && !textField && (
          <p className="text-muted-foreground px-3 py-2 text-xs">no match</p>
        )}
      </CommandList>
    </Command>
  )
}

// The values of one field with a check and a count each. The menu stays
// open, so a rider can tick more than one.
export function ValuesStep<T>({
  api,
  field,
  onBack,
}: {
  api: ListViewApi<T>
  field: ListField<T>
  onBack?: () => void
}) {
  const [query, setQuery] = useState("")
  const all = valueCounts(field, api.base)
  const q = query.trim().toLowerCase()
  const list = all.filter((v) => !q || v.label.toLowerCase().includes(q))
  const picked = api.state.filters.find((f) => f.field === field.key)?.values

  return (
    <Command shouldFilter={false}>
      {all.length > SEARCH_AFTER ? (
        <CommandInput
          autoFocus
          placeholder={`search ${field.name}…`}
          value={query}
          onValueChange={setQuery}
          onKeyDown={(event) => {
            if (event.key === "Backspace" && !query && onBack) onBack()
          }}
        />
      ) : (
        <BackKeys onBack={onBack} />
      )}
      <CommandList className="max-h-80">
        <CommandGroup heading={field.name}>
          {list.map((v) => {
            const on = picked?.includes(v.value) ?? false
            return (
              <CommandItem
                key={v.value}
                value={v.value}
                data-checked={on || undefined}
                onSelect={() => api.toggleValue(field.key, v.value)}
              >
                <CheckIcon className={on ? "" : "invisible"} />
                <span className="flex-1 truncate">{v.label}</span>
                <span className="text-muted-foreground text-xs tabular-nums">
                  {v.count}
                </span>
              </CommandItem>
            )
          })}
          {list.length === 0 && (
            <p className="text-muted-foreground px-2 py-2 text-xs">no match</p>
          )}
        </CommandGroup>
      </CommandList>
    </Command>
  )
}

// cmdk moves through items only while focus is inside the command. A list
// with no search box gets this hidden input to hold focus, and Backspace on
// it goes back a step.
function BackKeys({ onBack }: { onBack?: () => void }): ReactElement {
  return (
    <CommandInput
      autoFocus
      readOnly
      aria-label="values"
      containerClassName="sr-only"
      onKeyDown={(event) => {
        if (event.key === "Backspace" && onBack) onBack()
      }}
    />
  )
}

// The text of a text filter. It applies as the rider types, and Enter
// closes the menu. Enter on an empty box removes the filter.
export function TextStep<T>({
  api,
  field,
  initial = "",
  onDone,
  onBack,
}: {
  api: ListViewApi<T>
  field: ListField<T>
  initial?: string
  onDone: () => void
  onBack?: () => void
}) {
  const filter = api.state.filters.find((f) => f.field === field.key)
  const [text, setText] = useState(filter?.values[0] ?? initial)
  const op = opLabel("text", filter?.op ?? "contains", 1)

  return (
    <Command shouldFilter={false}>
      <p className="text-muted-foreground px-3 pt-2 text-xs">
        {field.name} {op}
      </p>
      <CommandInput
        autoFocus
        placeholder="type, then enter"
        value={text}
        onValueChange={(next) => {
          setText(next)
          if (next.trim()) api.setText(field.key, next)
          else if (filter) api.removeFilter(field.key)
        }}
        onKeyDown={(event) => {
          if (event.key === "Backspace" && !text && onBack) onBack()
          if (event.key !== "Enter") return
          event.preventDefault()
          if (text.trim()) api.setText(field.key, text)
          else api.removeFilter(field.key)
          onDone()
        }}
      />
    </Command>
  )
}
