// The pure part of the linear-style list views (a labs feature, see
// /settings): filter operators, value lists with counts, grouping and order.
// React lives in ~/hooks/use-list-view.ts and ~/components/list-view/*.

import { z } from "zod"

// --- Config ---

export type FieldKind = "text" | "enum" | "set"

export type ListField<T> = {
  key: string
  name: string
  kind: FieldKind
  // text: one string or several (each is searched). enum: one value. set:
  // the values the item has.
  get: (item: T) => string | readonly string[]
  // A fixed list of values. Without it the values come from the items.
  values?: readonly string[]
  label?: (value: string) => string
  // Shown in a token with three or more values: "3 riders".
  plural?: string
  // Counts for the filter menu from outside the loaded items, such as server
  // totals for a list that loads in pages.
  counts?: ReadonlyMap<string, number>
}

type ListViewDef<T> = {
  id: string
  name: string
  test: (item: T) => boolean
  // The empty state when the view itself has nothing (no filter applied).
  empty: string
}

type ListGroupDef<T> = {
  id: string
  name: string
  // One item can sit in more than one group (such as one group per tag).
  keys: (item: T) => readonly string[]
  label?: (key: string) => string
  sort?: (a: string, b: string, sizes: ReadonlyMap<string, number>) => number
}

type ListOrderDef<T> = {
  id: string
  name: string
  compare: (a: T, b: T) => number
}

export type ListLayout = "list" | "grid"

type ListToggleDef = {
  id: string
  name: string
  // Shown in the display menu only for this layout.
  layout?: ListLayout
  // Off unless the visitor turns it on.
  off?: boolean
}

export type ListConfig<T> = {
  noun: string
  views: readonly ListViewDef<T>[]
  fields: readonly ListField<T>[]
  groups: readonly ListGroupDef<T>[]
  defaultGroup: string
  orders: readonly ListOrderDef<T>[]
  toggles: readonly ListToggleDef[]
  layouts?: readonly ListLayout[]
  // Rows shown per group before a "show more" row.
  cap?: number
  // Show how many items each view holds next to its name, for a queue
  // where the counts are the point (such as the admin review queue).
  viewCounts?: boolean
  // Extra text at the right of a group header, such as "3 / 12 landed".
  groupExtra?: (
    items: readonly T[],
    context: { group: string; shows: (toggleId: string) => boolean },
  ) => string | null
}

export const NO_GROUPING = "none"

// --- State ---

const TEXT_OPS = ["contains", "starts", "exact"] as const
const ENUM_OPS = ["is", "not"] as const
const SET_OPS = ["any", "all", "none", "exact"] as const

const filterSchema = z.object({
  field: z.string(),
  op: z.string(),
  values: z.array(z.string()),
})

export type ListFilter = z.infer<typeof filterSchema>

// The search params a list view keeps in the URL. Every one is optional, so
// a plain link to the page shows the defaults. A bad value falls back to the
// default instead of failing the route.
export const listViewSearchSchema = z.object({
  view: z.string().optional().catch(undefined),
  filters: z.array(filterSchema).optional().catch(undefined),
  group: z.string().optional().catch(undefined),
  order: z.string().optional().catch(undefined),
  layout: z.enum(["list", "grid"]).optional().catch(undefined),
  hide: z.array(z.string()).optional().catch(undefined),
  show: z.array(z.string()).optional().catch(undefined),
})

export type ListViewSearch = z.infer<typeof listViewSearchSchema>

export type ListState = {
  view: string
  filters: ListFilter[]
  group: string
  order: string
  layout: ListLayout
  hidden: ReadonlySet<string>
}

function has<D extends { id: string }>(defs: readonly D[], id?: string) {
  return id !== undefined && defs.some((d) => d.id === id)
}

export function stateFromSearch<T>(
  config: ListConfig<T>,
  search: ListViewSearch,
): ListState {
  const hidden = new Set(
    config.toggles.filter((t) => t.off).map((toggle) => toggle.id),
  )
  for (const id of search.hide ?? []) hidden.add(id)
  for (const id of search.show ?? []) hidden.delete(id)
  const layouts = config.layouts ?? ["list"]

  return {
    view:
      search.view && has(config.views, search.view)
        ? search.view
        : (config.views[0]?.id ?? ""),
    filters: (search.filters ?? []).filter((f) => isValidFilter(config, f)),
    group:
      search.group &&
      (search.group === NO_GROUPING || has(config.groups, search.group))
        ? search.group
        : config.defaultGroup,
    order:
      search.order && has(config.orders, search.order)
        ? search.order
        : (config.orders[0]?.id ?? ""),
    layout:
      search.layout && layouts.includes(search.layout)
        ? search.layout
        : (layouts[0] ?? "list"),
    hidden,
  }
}

// The inverse of stateFromSearch: only what differs from the defaults goes
// into the URL, so a page at its defaults keeps a clean URL.
export function searchFromState<T>(
  config: ListConfig<T>,
  state: ListState,
): ListViewSearch {
  const defaults = stateFromSearch(config, {})
  const hide = config.toggles
    .filter((t) => !t.off && state.hidden.has(t.id))
    .map((t) => t.id)
  const show = config.toggles
    .filter((t) => t.off && !state.hidden.has(t.id))
    .map((t) => t.id)
  const filters = state.filters.filter((f) => f.values.some(Boolean))

  return {
    view: state.view === defaults.view ? undefined : state.view,
    filters: filters.length > 0 ? filters : undefined,
    group: state.group === defaults.group ? undefined : state.group,
    order: state.order === defaults.order ? undefined : state.order,
    layout: state.layout === defaults.layout ? undefined : state.layout,
    hide: hide.length > 0 ? hide : undefined,
    show: show.length > 0 ? show : undefined,
  }
}

function opsFor(kind: FieldKind): readonly string[] {
  if (kind === "text") return TEXT_OPS
  if (kind === "enum") return ENUM_OPS
  return SET_OPS
}

function isValidFilter<T>(config: ListConfig<T>, filter: ListFilter) {
  const field = config.fields.find((f) => f.key === filter.field)
  return Boolean(field && opsFor(field.kind).includes(filter.op))
}

// --- Labels ---

export function opLabel(kind: FieldKind, op: string, count: number) {
  const many = count > 1
  switch (`${kind}:${op}`) {
    case "text:contains": {
      return "contains"
    }
    case "text:starts": {
      return "starts with"
    }
    case "text:exact": {
      return "is exactly"
    }
    case "enum:is": {
      return many ? "is any of" : "is"
    }
    case "enum:not": {
      return many ? "is not any of" : "is not"
    }
    case "set:any": {
      return many ? "includes any of" : "includes"
    }
    case "set:all": {
      return "includes all of"
    }
    case "set:none": {
      return many ? "includes none of" : "excludes"
    }
    case "set:exact": {
      return "is exactly"
    }
    default: {
      return op
    }
  }
}

// The operators a token offers, with labels for the current value count.
export function opChoices(kind: FieldKind, count: number) {
  return opsFor(kind).map((op) => ({ op, label: opLabel(kind, op, count) }))
}

function valueLabel<T>(field: ListField<T>, value: string) {
  return field.label ? field.label(value) : value
}

// The value part of a filter token: "flip, spin" or "3 elements".
export function filterSummary<T>(field: ListField<T>, filter: ListFilter) {
  if (field.kind === "text") return `"${filter.values[0] ?? ""}"`
  if (filter.values.length > 2) {
    return `${filter.values.length} ${field.plural ?? "values"}`
  }
  return filter.values.map((v) => valueLabel(field, v)).join(", ")
}

// --- Filtering ---

// Lowercase letters and digits only, so "180 unispin" matches "180-unispin".
function normalize(text: string) {
  return text.toLowerCase().replaceAll(/[^a-z0-9]/g, "")
}

function asList(value: string | readonly string[]): readonly string[] {
  return typeof value === "string" ? [value] : value
}

function matchesFilter<T>(
  field: ListField<T>,
  filter: ListFilter,
  item: T,
): boolean {
  const value = field.get(item)

  if (field.kind === "text") {
    const query = normalize(filter.values[0] ?? "")
    if (!query) return true
    const hay = asList(value).map(normalize)
    if (filter.op === "starts") return hay.some((h) => h.startsWith(query))
    if (filter.op === "exact") return hay.includes(query)
    return hay.some((h) => h.includes(query))
  }

  if (filter.values.length === 0) return true

  if (field.kind === "enum") {
    const hit = asList(value).some((v) => filter.values.includes(v))
    return filter.op === "not" ? !hit : hit
  }

  const has = new Set(asList(value))
  switch (filter.op) {
    case "all": {
      return filter.values.every((v) => has.has(v))
    }
    case "none": {
      return !filter.values.some((v) => has.has(v))
    }
    case "exact": {
      return (
        has.size === filter.values.length &&
        filter.values.every((v) => has.has(v))
      )
    }
    default: {
      return filter.values.some((v) => has.has(v))
    }
  }
}

export function inView<T>(config: ListConfig<T>, view: string, items: T[]) {
  const def = config.views.find((v) => v.id === view) ?? config.views[0]
  return def ? items.filter((item) => def.test(item)) : items
}

export function applyFilters<T>(
  config: ListConfig<T>,
  filters: readonly ListFilter[],
  items: T[],
) {
  const active = filters.flatMap((filter) => {
    const field = config.fields.find((f) => f.key === filter.field)
    return field ? [{ field, filter }] : []
  })
  if (active.length === 0) return items
  return items.filter((item) =>
    active.every(({ field, filter }) => matchesFilter(field, filter, item)),
  )
}

export function sortItems<T>(config: ListConfig<T>, order: string, items: T[]) {
  const def = config.orders.find((o) => o.id === order) ?? config.orders[0]
  return def ? items.toSorted(def.compare) : items
}

// The values a field offers in the filter menu, each with how many items in
// the current view have it.
export function valueCounts<T>(field: ListField<T>, items: readonly T[]) {
  const counts = new Map<string, number>()
  for (const value of field.values ?? []) counts.set(value, 0)
  if (field.counts) {
    for (const [value, count] of field.counts) {
      if (!field.values || counts.has(value)) counts.set(value, count)
    }
  } else {
    for (const item of items) {
      for (const value of asList(field.get(item))) {
        if (!value) continue
        if (!field.values && !counts.has(value)) counts.set(value, 0)
        if (counts.has(value)) counts.set(value, (counts.get(value) ?? 0) + 1)
      }
    }
  }
  const list = [...counts].map(([value, count]) => ({
    value,
    label: valueLabel(field, value),
    count,
  }))
  return field.values
    ? list
    : list.toSorted((a, b) => a.label.localeCompare(b.label))
}

// Values of every non-text field whose label holds the query, for the first
// step of the filter menu ("elements: flip").
export function searchValues<T>(
  config: ListConfig<T>,
  items: readonly T[],
  query: string,
  limit = 8,
) {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const hits: { field: ListField<T>; value: string; label: string }[] = []
  for (const field of config.fields) {
    if (field.kind === "text") continue
    for (const { value, label, count } of valueCounts(field, items)) {
      if (hits.length >= limit) return hits
      if (count > 0 && label.toLowerCase().includes(q)) {
        hits.push({ field, value, label })
      }
    }
  }
  return hits
}

// --- Grouping ---

export type ListGroup<T> = {
  key: string
  label: string
  items: T[]
}

// Items keep their order inside each group. Groups come in the order of
// their first item unless the group def sorts them.
export function groupItems<T>(
  config: ListConfig<T>,
  group: string,
  items: T[],
): ListGroup<T>[] | null {
  const def = config.groups.find((g) => g.id === group)
  if (!def || group === NO_GROUPING) return null

  const map = new Map<string, T[]>()
  for (const item of items) {
    for (const key of def.keys(item)) {
      const list = map.get(key)
      if (list) list.push(item)
      else map.set(key, [item])
    }
  }

  let keys = [...map.keys()]
  if (def.sort) {
    const sizes = new Map([...map].map(([k, list]) => [k, list.length]))
    const sort = def.sort
    keys = keys.toSorted((a, b) => sort(a, b, sizes))
  }

  return keys.map((key) => ({
    key,
    label: def.label ? def.label(key) : key,
    items: map.get(key) ?? [],
  }))
}

// --- Filter edits ---

export function toggleValue<T>(
  config: ListConfig<T>,
  filters: ListFilter[],
  fieldKey: string,
  value: string,
): ListFilter[] {
  const field = config.fields.find((f) => f.key === fieldKey)
  if (!field) return filters
  const existing = filters.find((f) => f.field === fieldKey)
  if (!existing) {
    const op = field.kind === "enum" ? "is" : "any"
    return [...filters, { field: fieldKey, op, values: [value] }]
  }
  const values = existing.values.includes(value)
    ? existing.values.filter((v) => v !== value)
    : [...existing.values, value]
  if (values.length === 0) return filters.filter((f) => f !== existing)
  return filters.map((f) => (f === existing ? { ...f, values } : f))
}

export function setText<T>(
  config: ListConfig<T>,
  filters: ListFilter[],
  fieldKey: string,
  text: string,
): ListFilter[] {
  const field = config.fields.find((f) => f.key === fieldKey)
  if (!field) return filters
  const existing = filters.find((f) => f.field === fieldKey)
  if (!existing) {
    return [...filters, { field: fieldKey, op: "contains", values: [text] }]
  }
  return filters.map((f) => (f === existing ? { ...f, values: [text] } : f))
}

export function setOp(
  filters: ListFilter[],
  fieldKey: string,
  op: string,
): ListFilter[] {
  return filters.map((f) => (f.field === fieldKey ? { ...f, op } : f))
}

export function removeFilter(
  filters: ListFilter[],
  fieldKey: string,
): ListFilter[] {
  return filters.filter((f) => f.field !== fieldKey)
}
