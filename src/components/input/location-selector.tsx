import { useMutation } from "@tanstack/react-query"
import { Check, ChevronsUpDown } from "lucide-react"
import { useCallback, useRef, useState } from "react"
import { toast } from "sonner"
import { useDebounceCallback } from "usehooks-ts"

import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "~/components/ui/command"
import { useFormField } from "~/components/ui/form"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "~/components/ui/popover"
import { Separator } from "~/components/ui/separator"
import { location } from "~/lib/location"
import { cn } from "~/lib/utils"

import type { SelectLocation } from "~/db/schema"

type LocationSelectorLocation = Omit<SelectLocation, "userId">

type SelectOption = { label: string; value: string }

type SearchState =
  | { status: "idle" }
  | { status: "results"; options: SelectOption[] }
  | { status: "empty" }

const IDLE: SearchState = { status: "idle" }
const EMPTY: SearchState = { status: "empty" }

export function LocationSelector({
  onUpdate,
  placeholder = "",
}: {
  onUpdate: (location: LocationSelectorLocation | undefined) => void
  placeholder?: string
}) {
  const { formItemId } = useFormField()
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<SelectOption>()
  const [search, setSearch] = useState<SearchState>(IDLE)
  // The query the user last typed; responses for any other query are stale.
  const latestQueryRef = useRef("")
  const options = search.status === "results" ? search.options : []

  const { isPending: isFetchingCities, mutate: fetchCities } = useMutation({
    mutationFn: location.searchCities.fn,
  })

  const { mutate: fetchPlace } = useMutation({
    mutationFn: location.place.fn,
  })

  const exchangeForPlaceId = useCallback(
    async ({ placeId, placeName }: { placeId: string; placeName: string }) => {
      fetchPlace({ data: { placeId, placeName } }, { onSuccess: onUpdate })
    },
    [fetchPlace, onUpdate],
  )

  const debouncedSearch = useDebounceCallback(
    useCallback(
      async (query: string) => {
        fetchCities(
          { data: { query } },
          {
            onError: (error) => {
              if (query !== latestQueryRef.current) return
              toast.error(error.message)
              setSearch(EMPTY)
            },
            onSuccess(data) {
              if (query !== latestQueryRef.current) return
              setSearch(
                data.length === 0
                  ? EMPTY
                  : {
                      status: "results",
                      options: data.map((place) => ({
                        label: place.description,
                        value: place.placeId,
                      })),
                    },
              )
            },
          },
        )
      },
      [fetchCities],
    ),
  )

  const displayedValue = selected?.label ?? placeholder

  const fetching = isFetchingCities
  return (
    <div>
      <Popover onOpenChange={setOpen} open={open}>
        <PopoverTrigger
          id={formItemId}
          aria-expanded={open}
          className="border-input ring-offset-background focus-visible:ring-ring dark:bg-input/30 flex h-9 w-full items-center justify-between overflow-hidden rounded-md border bg-transparent px-3 py-1 text-sm focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden sm:text-base"
          role="combobox"
        >
          <span className="truncate">{displayedValue}</span>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-xs p-0">
          <Command shouldFilter={false}>
            <CommandInput
              className="w-xs"
              containerClassName={
                search.status === "idle" ? "border-b-0" : undefined
              }
              isFetching={fetching}
              onValueChange={(nextQuery) => {
                latestQueryRef.current = nextQuery
                if (!nextQuery) {
                  debouncedSearch.cancel()
                  setSearch(IDLE)
                  return
                }
                // keep showing previous results while the next search runs
                setSearch((prev) => (prev.status === "empty" ? IDLE : prev))
                debouncedSearch(nextQuery)
              }}
              placeholder="search..."
            />
            {search.status === "empty" && (
              <p className="border-t py-6 text-center text-sm">
                No city found.
              </p>
            )}

            {options.length > 0 && (
              <>
                <Separator />

                <CommandGroup>
                  <CommandList>
                    {options.map((option) => (
                      <CommandItem
                        key={option.value}
                        onSelect={(value) => {
                          if (value === selected?.value) {
                            // deselect
                            setSelected(undefined)
                            onUpdate(undefined)
                          } else {
                            const match = options.find(
                              (option) => option.value === value,
                            )
                            if (match) {
                              exchangeForPlaceId({
                                placeId: match.value,
                                placeName: option.label,
                              })
                              setSelected(match)
                            }
                          }
                          setOpen(false)
                        }}
                        value={option.value}
                      >
                        <Check
                          className={cn(
                            "mr-2 size-4",
                            selected?.value === option.value
                              ? "opacity-100"
                              : "opacity-0",
                          )}
                        />
                        {option.label}
                      </CommandItem>
                    ))}
                  </CommandList>
                </CommandGroup>
              </>
            )}
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  )
}
