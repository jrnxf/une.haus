import { useDebouncedCallback } from "@tanstack/react-pacer"
import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router"
import {
  createColumnHelper,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table"
import { useVirtualizer } from "@tanstack/react-virtual"
import { CheckIcon } from "lucide-react"
import { useCallback, useMemo, useRef, useState } from "react"
import { z } from "zod"

import { ContentHeaderRow } from "~/components/content-header-row"
import {
  type ActiveFilter,
  type FilterField,
  Filters,
} from "~/components/filters/filters"
import { NoResultsEmpty } from "~/components/no-results-empty"
import { PageHeader } from "~/components/page-header"
import { DataGrid } from "~/components/reui/data-grid/data-grid"
import { DataGridColumnHeader } from "~/components/reui/data-grid/data-grid-column-header"
import { VirtualizedDataGridTable } from "~/components/reui/data-grid/virtualized-data-grid-table"
import { TricksListView } from "~/components/tricks/tricks-list-view"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { normalizeMultiOperator } from "~/hooks/use-filtered-list"
import { useLab } from "~/lib/labs/hooks"
import { listViewSearchSchema } from "~/lib/list-view/engine"
import { commaArrayOf } from "~/lib/schema-utils"
import { seo } from "~/lib/seo"
import { useSessionUser } from "~/lib/session/hooks"
import { type Trick, tricks } from "~/lib/tricks"
import { useLandings } from "~/lib/tricks/landings/hooks"

const tricksSearchSchema = z.object({
  name: z.string().optional(),
  name_op: z.string().optional(),
  elements: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((val) => {
      if (!val) return undefined
      const arr = typeof val === "string" ? val.split(",").filter(Boolean) : val
      return arr.length > 0 ? arr : undefined
    }),
  elements_op: z.string().optional(),
  landed: commaArrayOf(["landed", "not-landed"]),
  // The linear-style list view (labs) keeps its own params.
  ...listViewSearchSchema.shape,
})

const LANDED_FILTER_OPTIONS = [
  { value: "landed", label: "landed" },
  { value: "not-landed", label: "not landed" },
]

export const Route = createFileRoute("/tricks/")({
  validateSearch: tricksSearchSchema,
  loader: async ({ context }) => {
    const user = context.session.user
    const linear = context.session.labs.includes("linear-filters")
    await Promise.all([
      context.queryClient.ensureQueryData(tricks.graph.queryOptions()),
      // The linear list view groups and filters by landed, so it needs the
      // landings in the first render.
      linear && user
        ? context.queryClient.ensureQueryData(
            tricks.landings.forUser.queryOptions({ userId: user.id }),
          )
        : undefined,
    ])
  },
  head: () =>
    seo({
      title: "tricks",
      description: "browse the trick database on une.haus",
      path: "/tricks",
    }),
  component: TricksPage,
})

function TricksPage() {
  const linear = useLab("linear-filters")
  return linear ? <TricksListView /> : <TricksListPage />
}

const strip = (s: string) => s.toLowerCase().replaceAll(/[^a-z0-9]/g, "")

const columnHelper = createColumnHelper<Trick>()

const baseColumns = [
  columnHelper.accessor("name", {
    header: ({ column }) => (
      <DataGridColumnHeader column={column} title="name" />
    ),
    meta: {
      headerClassName: "w-[280px] min-w-[280px] max-w-[280px]",
      cellClassName: "w-[280px] min-w-[280px] max-w-[280px] truncate",
    },
    cell: (info) => (
      <span className="font-medium">
        {info
          .getValue()
          .split("-")
          .map((part, i, arr) => (
            <span key={i}>
              {part}
              {i < arr.length - 1 && (
                <span className="bg-muted-foreground/35 mx-0.5 inline-block size-0.5 rounded-full align-middle" />
              )}
            </span>
          ))}
      </span>
    ),
    sortingFn: (a, b) => {
      const aName = a.original.name
      const bName = b.original.name
      const aNum = /^\d/.test(aName)
      const bNum = /^\d/.test(bName)
      if (aNum !== bNum) return aNum ? 1 : -1
      if (aNum && bNum) {
        const aVal = Number.parseInt(aName, 10)
        const bVal = Number.parseInt(bName, 10)
        if (aVal !== bVal) return aVal - bVal
      }
      return aName.localeCompare(bName)
    },
  }),
  columnHelper.accessor("description", {
    header: ({ column }) => (
      <DataGridColumnHeader column={column} title="description" />
    ),
    cell: (info) => {
      const val = info.getValue()
      if (!val) return null
      return val.length > 50 ? `${val.slice(0, 50)}...` : val
    },
    meta: {
      headerClassName: "hidden md:table-cell",
      cellClassName: "hidden md:table-cell truncate",
    },
  }),
  columnHelper.accessor("elements", {
    header: ({ column }) => (
      <DataGridColumnHeader column={column} title="elements" />
    ),
    cell: (info) => {
      const elems = info.getValue()
      if (elems.length === 0) return null
      return (
        <div className="flex gap-1">
          {elems.map((e) => (
            <Badge
              key={e}
              variant="secondary"
              className="px-1.5 py-0.5 md:px-2.5"
            >
              {e}
            </Badge>
          ))}
        </div>
      )
    },
    enableSorting: false,
  }),
]

function TricksListPage() {
  const { data } = useSuspenseQuery(tricks.graph.queryOptions())
  const searchParams = Route.useSearch()
  const routeNavigate = Route.useNavigate()
  const navigate = useNavigate()
  const sessionUser = useSessionUser()
  const { landedSet } = useLandings()
  const [sorting, setSorting] = useState<SortingState>([
    { id: "name", desc: false },
  ])

  // Local state for immediate input feedback
  const [nameInput, setNameInput] = useState(searchParams.name ?? "")
  const [elements, setElements] = useState<string[]>(
    searchParams.elements ?? [],
  )
  const [landedFilter, setLandedFilter] = useState<string[]>(
    searchParams.landed ?? [],
  )
  const [name_op, setName_op] = useState(searchParams.name_op ?? "contains")
  const [elements_op, setElements_op] = useState<"contain" | "equal">(
    normalizeMultiOperator(searchParams.elements_op),
  )

  // Debounced navigate — updates URL after wait period
  // searchParams.* serve as the debounced filtering values
  const debouncedNavigate = useDebouncedCallback(
    (updates: {
      name?: string
      name_op?: string
      elements?: string[]
      elements_op?: string
      landed?: string[]
    }) => {
      routeNavigate({
        search: {
          name: updates.name || undefined,
          name_op: updates.name ? updates.name_op : undefined,
          elements:
            updates.elements && updates.elements.length > 0
              ? updates.elements
              : undefined,
          elements_op:
            updates.elements && updates.elements.length > 0
              ? updates.elements_op
              : undefined,
          landed:
            updates.landed && updates.landed.length > 0
              ? updates.landed
              : undefined,
        },
        replace: true,
      })
    },
    { wait: 200 },
  )

  // Track which filter fields are open (text filters can be open with empty value)
  const [activeFields, setActiveFields] = useState<Set<string>>(() => {
    const initial = new Set<string>()
    if (nameInput) initial.add("name")
    if (elements.length > 0) initial.add("elements")
    if (landedFilter.length > 0) initial.add("landed")
    return initial
  })

  const filterFields: FilterField[] = useMemo(
    () => [
      {
        key: "name",
        label: "name",
        type: "text" as const,
        placeholder: "search...",
        operators: [
          { value: "contains", label: "contains" },
          { value: "starts_with", label: "starts with" },
          { value: "is", label: "is exactly" },
        ],
        defaultOperator: "contains",
      },
      {
        key: "elements",
        label: "elements",
        type: "multiselect" as const,
        operators: [
          { value: "contain", label: "contain" },
          { value: "equal", label: "equal" },
        ],
        defaultOperator: "contain",
        options: data.elements.map((e: string) => ({ value: e, label: e })),
      },
      // Landings are per-rider — the filter only makes sense signed in
      ...(sessionUser
        ? [
            {
              key: "landed",
              label: "landed",
              type: "multiselect" as const,
              options: LANDED_FILTER_OPTIONS,
            },
          ]
        : []),
    ],
    [data.elements, sessionUser],
  )

  // Derive filters from LOCAL state (immediate feedback, not URL)
  const filters = useMemo<ActiveFilter[]>(() => {
    const result: ActiveFilter[] = []
    if (activeFields.has("name")) {
      result.push({
        id: "name",
        field: "name",
        operator: name_op,
        values: nameInput ? [nameInput] : [],
      })
    }
    if (activeFields.has("elements") || elements.length > 0) {
      result.push({
        id: "elements",
        field: "elements",
        operator: elements_op,
        values: elements,
      })
    }
    if (activeFields.has("landed") || landedFilter.length > 0) {
      result.push({
        id: "landed",
        field: "landed",
        operator: "contain",
        values: landedFilter,
      })
    }
    return result
  }, [nameInput, elements, landedFilter, activeFields, name_op, elements_op])

  const handleFiltersChange = useCallback(
    (next: ActiveFilter[]) => {
      const nameFilter = next.find((f) => f.field === "name")
      const elementsFilter = next.find((f) => f.field === "elements")
      const landedFilterNext = next.find((f) => f.field === "landed")

      setActiveFields((prev) => {
        const wantName = Boolean(nameFilter)
        const wantElements = Boolean(elementsFilter)
        const wantLanded = Boolean(landedFilterNext)
        if (
          prev.has("name") === wantName &&
          prev.has("elements") === wantElements &&
          prev.has("landed") === wantLanded
        ) {
          return prev
        }
        const s = new Set<string>()
        if (wantName) s.add("name")
        if (wantElements) s.add("elements")
        if (wantLanded) s.add("landed")
        return s
      })

      const newName = nameFilter?.values[0] || ""
      const newNameOp = nameFilter?.operator ?? "contains"
      const newElements =
        elementsFilter && elementsFilter.values.length > 0
          ? elementsFilter.values
          : []
      const newElementsOp = normalizeMultiOperator(elementsFilter?.operator)
      const newLanded =
        landedFilterNext && landedFilterNext.values.length > 0
          ? landedFilterNext.values
          : []

      // Update local state immediately for instant feedback
      setNameInput(newName)
      if (nameFilter) setName_op(newNameOp)
      setElements(newElements)
      if (elementsFilter) setElements_op(newElementsOp)
      setLandedFilter(newLanded)

      // Debounced URL update via router
      debouncedNavigate({
        name: newName,
        name_op: newNameOp,
        elements: newElements,
        elements_op: newElementsOp,
        landed: newLanded,
      })
    },
    [debouncedNavigate],
  )

  // searchParams.* act as the debounced filter values (they update when
  // debouncedNavigate fires, not on every keystroke)
  const filteredTricks = useMemo(() => {
    let result = data.tricks

    if (searchParams.name) {
      const q = searchParams.name
        .toLowerCase()
        .trim()
        .replaceAll(/[^a-z0-9]/g, "")
      if (q) {
        const op = searchParams.name_op ?? "contains"
        switch (op) {
          case "contains": {
            result = result.filter(
              (t: Trick) =>
                strip(t.name).includes(q) ||
                t.alternateNames.some((n) => strip(n).includes(q)),
            )

            break
          }
          case "starts_with": {
            result = result.filter(
              (t: Trick) =>
                strip(t.name).startsWith(q) ||
                t.alternateNames.some((n) => strip(n).startsWith(q)),
            )

            break
          }
          case "is": {
            result = result.filter((t: Trick) => strip(t.name) === q)

            break
          }
          // No default
        }
      }
    }

    const elements = searchParams.elements
    if (elements && elements.length > 0) {
      const op = normalizeMultiOperator(searchParams.elements_op)
      if (op === "contain") {
        result = result.filter((t: Trick) =>
          elements.some((v) => t.elements.includes(v)),
        )
      } else if (op === "equal") {
        result = result.filter((t: Trick) => {
          const trickSet = new Set(t.elements)
          const filterSet = new Set(elements)
          if (trickSet.size !== filterSet.size) return false
          for (const v of filterSet) {
            if (!trickSet.has(v)) return false
          }
          return true
        })
      }
    }

    if (sessionUser && searchParams.landed && searchParams.landed.length > 0) {
      const wants = new Set(searchParams.landed)
      result = result.filter((t: Trick) => {
        const isLanded = landedSet.has(t.id)
        if (wants.has("landed") && isLanded) return true
        if (wants.has("not-landed") && !isLanded) return true
        return false
      })
    }

    return result
  }, [
    data.tricks,
    searchParams.name,
    searchParams.name_op,
    searchParams.elements,
    searchParams.elements_op,
    searchParams.landed,
    sessionUser,
    landedSet,
  ])

  // Read-only landing glyph: check = landed
  const columns = useMemo(() => {
    if (!sessionUser) return baseColumns
    const glyphColumn = columnHelper.display({
      id: "landed",
      // oxlint-disable-next-line react/no-unstable-nested-components -- tanstack-table header renderer inside a memoized column def, not a React component
      header: () => <span className="sr-only">landed</span>,
      meta: {
        headerClassName: "w-8 min-w-8 max-w-8",
        cellClassName: "w-8 min-w-8 max-w-8",
      },
      // oxlint-disable-next-line react/no-unstable-nested-components -- tanstack-table cell renderer inside a memoized column def, not a React component
      cell: (info) => {
        const trick = info.row.original
        if (landedSet.has(trick.id)) {
          return (
            <CheckIcon
              aria-label="landed"
              className="text-muted-foreground size-3.5"
            />
          )
        }
        return null
      },
    })
    return [...baseColumns, glyphColumn]
  }, [sessionUser, landedSet])

  const landedCount = useMemo(
    () => data.tricks.filter((t: Trick) => landedSet.has(t.id)).length,
    [data.tricks, landedSet],
  )

  const table = useReactTable({
    data: filteredTricks,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  const rows = table.getRowModel().rows
  const scrollRef = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 32,
    overscan: 20,
    initialRect: { width: 0, height: 800 },
  })

  const handleRowClick = useCallback(
    (trick: Trick) => {
      navigate({
        to: "/tricks/$trickId",
        params: { trickId: String(trick.id) },
      })
    },
    [navigate],
  )

  return (
    <>
      <PageHeader maxWidth="max-w-3xl">
        <PageHeader.Breadcrumbs>
          <PageHeader.Crumb>tricks</PageHeader.Crumb>
        </PageHeader.Breadcrumbs>
      </PageHeader>

      <div className="mx-auto flex min-h-0 w-full flex-1 flex-col gap-4 p-4">
        <ContentHeaderRow
          className="max-w-none"
          left={
            <Filters
              fields={filterFields}
              filters={filters}
              onFiltersChange={handleFiltersChange}
            />
          }
          right={
            <>
              {/* Hidden on a phone, where the search box needs the room. */}
              {sessionUser && (
                <span className="text-muted-foreground self-center text-sm tabular-nums max-sm:hidden">
                  {landedCount} / {data.tricks.length} landed
                </span>
              )}
              <Button asChild variant="secondary">
                <Link to="/tricks/glossary/elements">glossary</Link>
              </Button>
              <Button asChild>
                <Link to="/tricks/create">create</Link>
              </Button>
            </>
          }
        />

        {filteredTricks.length === 0 ? (
          <div className="flex flex-1 items-center justify-center">
            <NoResultsEmpty />
          </div>
        ) : (
          <DataGrid
            table={table}
            recordCount={filteredTricks.length}
            onRowClick={handleRowClick}
            tableLayout={{
              dense: true,
              headerSticky: true,
              headerBackground: true,
              headerBorder: true,
              rowBorder: true,
            }}
          >
            <VirtualizedDataGridTable
              table={table}
              virtualizer={virtualizer}
              scrollRef={scrollRef}
            />
          </DataGrid>
        )}
      </div>
    </>
  )
}
