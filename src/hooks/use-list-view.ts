import { useHotkey } from "@tanstack/react-hotkeys"
import { useDebouncedCallback } from "@tanstack/react-pacer"
import { useMemo, useState } from "react"

import {
  applyFilters,
  groupItems,
  inView,
  type ListConfig,
  type ListFilter,
  type ListGroup,
  type ListLayout,
  type ListState,
  type ListViewSearch,
  removeFilter,
  searchFromState,
  setOp,
  setText,
  sortItems,
  stateFromSearch,
  toggleValue,
} from "~/lib/list-view/engine"

export type ListViewApi<T> = {
  config: ListConfig<T>
  state: ListState
  // Items in the current view, before filters.
  base: T[]
  // Items after the view, the filters and the order.
  visible: T[]
  // null when the list has no grouping.
  groups: ListGroup<T>[] | null
  shows: (toggleId: string) => boolean
  // How many items a view holds, before filters. Zero unless the config
  // asks for view counts.
  viewCount: (viewId: string) => number
  isFolded: (groupKey: string) => boolean
  isExpanded: (groupKey: string) => boolean
  setView: (view: string) => void
  setFilters: (filters: ListFilter[]) => void
  toggleValue: (field: string, value: string) => void
  setText: (field: string, text: string) => void
  setOp: (field: string, op: string) => void
  removeFilter: (field: string) => void
  clearFilters: () => void
  setGroup: (group: string) => void
  setOrder: (order: string) => void
  setLayout: (layout: ListLayout) => void
  toggleShow: (toggleId: string) => void
  toggleFold: (groupKey: string) => void
  expand: (groupKey: string) => void
}

// State for one linear-style list. Local state gives instant feedback, and a
// debounced callback writes it to the URL (see docs/filtering.md).
export function useListView<T>({
  config,
  items,
  search,
  onSearchChange,
}: {
  config: ListConfig<T>
  items: T[]
  search: ListViewSearch
  onSearchChange: (search: ListViewSearch) => void
}): ListViewApi<T> {
  const [state, setState] = useState(() => stateFromSearch(config, search))
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set())
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set())

  const writeUrl = useDebouncedCallback(
    (next: ListState) => onSearchChange(searchFromState(config, next)),
    { wait: 200 },
  )

  const update = (next: ListState) => {
    setState(next)
    writeUrl(next)
  }

  const base = useMemo(
    () => inView(config, state.view, items),
    [config, state.view, items],
  )
  const viewCounts = useMemo(
    () =>
      new Map(
        config.viewCounts
          ? config.views.map((v) => [v.id, items.filter(v.test).length])
          : [],
      ),
    [config, items],
  )
  const visible = useMemo(
    () =>
      sortItems(config, state.order, applyFilters(config, state.filters, base)),
    [config, state.order, state.filters, base],
  )
  const groups = useMemo(
    () => groupItems(config, state.group, visible),
    [config, state.group, visible],
  )

  // Fold and expand keys carry the grouping, so a fold in one grouping does
  // not fold a same-named group in another.
  const groupKey = (key: string) => `${state.group}:${key}`

  return {
    config,
    state,
    base,
    visible,
    groups,
    shows: (id) => !state.hidden.has(id),
    viewCount: (id) => viewCounts.get(id) ?? 0,
    isFolded: (key) => folded.has(groupKey(key)),
    isExpanded: (key) => expanded.has(groupKey(key)),
    setView: (view) => update({ ...state, view }),
    setFilters: (filters) => update({ ...state, filters }),
    toggleValue: (field, value) =>
      update({
        ...state,
        filters: toggleValue(config, state.filters, field, value),
      }),
    setText: (field, text) =>
      update({
        ...state,
        filters: setText(config, state.filters, field, text),
      }),
    setOp: (field, op) =>
      update({ ...state, filters: setOp(state.filters, field, op) }),
    removeFilter: (field) =>
      update({ ...state, filters: removeFilter(state.filters, field) }),
    clearFilters: () => update({ ...state, filters: [] }),
    setGroup: (group) => update({ ...state, group }),
    setOrder: (order) => update({ ...state, order }),
    setLayout: (layout) => update({ ...state, layout }),
    toggleShow: (id) => {
      const hidden = new Set(state.hidden)
      if (hidden.has(id)) hidden.delete(id)
      else hidden.add(id)
      update({ ...state, hidden })
    },
    toggleFold: (key) => {
      const next = new Set(folded)
      const k = groupKey(key)
      if (next.has(k)) next.delete(k)
      else next.add(k)
      setFolded(next)
    },
    expand: (key) => setExpanded(new Set(expanded).add(groupKey(key))),
  }
}

// F opens the filter menu of the list on the page, as in Linear. Desktop and
// phone each render a filter button, so this clicks the one that shows.
export function useFilterHotkey() {
  useHotkey(
    "F",
    (event) => {
      const triggers = document.querySelectorAll<HTMLElement>(
        "[data-list-filter-trigger]",
      )
      const trigger = [...triggers].find((el) => el.checkVisibility())
      if (!trigger) return
      event.preventDefault()
      trigger.click()
    },
    { ignoreInputs: true },
  )
}
