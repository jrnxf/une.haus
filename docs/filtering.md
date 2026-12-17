# Filtered List Pages

Filtered list pages use a two-layer pattern: **local state** for instant input feedback + **debounced `router.navigate`** for URL updates and data fetching.

## Why this pattern?

- `nuqs` with `shallow: false` triggers a TanStack Router navigation on every setter call, re-running `loaderDeps`, the async loader, and entering a pending state that disrupts the component tree
- `nuqs` with `shallow: true` avoids router navigation but still ties input value to URL serialization/deserialization on every keystroke
- `useState` gives instant feedback with zero overhead. The URL only needs to update after a debounce, which `useDebouncedCallback` + `navigate({ replace: true })` handles idiomatically through TanStack Router

## Data flow

```
Type → useState (instant) → debouncedNavigate (200ms) → URL updates
  → loaderDeps detects change → loader skips on "stay" (no blocking)
  → Route.useSearch() returns new params → useDeferredValue defers them
  → React keeps old UI visible until new data arrives
```

## Route definition

```tsx
import { useDebouncedCallback } from "@tanstack/react-pacer"

export const Route = createFileRoute("/items/")({
  validateSearch: items.list.schema,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps, cause }) => {
    // Skip on "stay" — when the user is already on this route and
    // loaderDeps changed (i.e. filter input). The component's
    // useDeferredValue + Suspense boundary handle client-side transitions.
    // Only await on "enter" (navigation) and "preload" (hover intent)
    // so SSR has data on first paint.
    if (cause === "stay") return
    await context.queryClient.ensureInfiniteQueryData(
      items.list.infiniteQueryOptions(deps),
    )
  },
  component: RouteComponent,
})
```

Key points:

- `loaderDeps: ({ search }) => search` — loader re-runs only when URL search params change (which happens after the debounce)
- `cause === "stay"` — when the user is already on the route and deps change (filter input), skip the loader to avoid blocking rendering. The component handles the transition via `useDeferredValue` + `<Suspense>`
- `cause === "enter"` — navigating to the route (hard reload, link click). Loader awaits so SSR has data on first paint
- `cause === "preload"` — hover-intent preload. Loader awaits so data is ready on click

### Why skip the loader on "stay"?

When `loaderDeps` change, TanStack Router re-runs the async loader. If the loader `await`s, the router **blocks rendering** and unmounts the current component while the loader resolves. Since no `pendingComponent` is configured, this causes a blank page flash.

By returning early on `"stay"`, the router doesn't block. The component renders immediately, `useDeferredValue` keeps old search params so `useSuspenseInfiniteQuery` finds cached data, and React shows old results until new data arrives.

## Component pattern

The query that depends on filter params lives in a **child component** wrapped in `<Suspense>`. This keeps the filters visible and interactive even if the query suspends (e.g. on cold cache).

```tsx
function RouteComponent() {
  const searchParams = Route.useSearch()
  const navigate = Route.useNavigate()

  // 1. Local state for immediate input feedback
  const [query, setQuery] = useState(searchParams.q ?? "")
  const [tags, setTags] = useState<string[]>(searchParams.tags ?? [])

  // 2. Debounced navigate — updates URL (and loaderDeps) after wait period
  const debouncedNavigate = useDebouncedCallback(
    (updates: { q?: string; tags?: string[] }) => {
      navigate({
        search: {
          q: updates.q || undefined,
          tags:
            updates.tags && updates.tags.length > 0
              ? updates.tags
              : undefined,
        },
        replace: true,
      })
    },
    { wait: 200 },
  )

  // 3. useDeferredValue on URL search params — prevents suspense flash
  const deferredQ = useDeferredValue(searchParams.q)
  const deferredTags = useDeferredValue(searchParams.tags)

  // 4. Handlers update local state + trigger debounced navigate
  const handleChange = (newQ: string, newTags: string[]) => {
    setQuery(newQ)
    setTags(newTags)
    debouncedNavigate({ q: newQ, tags: newTags })
  }

  const queryParams = useMemo(
    () => ({
      q: deferredQ || undefined,
      tags:
        deferredTags && deferredTags.length > 0 ? deferredTags : undefined,
    }),
    [deferredQ, deferredTags],
  )

  return (
    <>
      <Filters ... />
      {/* Suspense boundary keeps filters visible during cold-cache loads */}
      <Suspense fallback={<SuspenseLoader />}>
        <ItemsList queryParams={queryParams} />
      </Suspense>
    </>
  )
}

// 5. Child component with the suspense query
function ItemsList({ queryParams }: { queryParams: { q?: string; tags?: string[] } }) {
  const { data } = useSuspenseInfiniteQuery(
    items.list.infiniteQueryOptions(queryParams),
  )
  // render list...
}
```

## Why `useDeferredValue`?

When the debounced navigate fires, `Route.useSearch()` updates with new params. `useDeferredValue` defers these new params — React keeps rendering with old values (cache hit) while concurrently trying the new values. If new data isn't cached yet, React abandons the concurrent render and keeps showing old results instead of triggering Suspense.

The `<Suspense>` boundary is a safety net for cold loads (no cached data at all, e.g. first page load without SSR data). Give it a visible fallback — `<SuspenseLoader />` from `~/components/suspense-loader` is the shared spinner — so a cold load shows progress instead of a blank region.

## Client-side filtering variant (tricks)

When all data is loaded upfront and filtering is client-side, the pattern simplifies:

- No `loaderDeps` needed (loader doesn't depend on search params)
- No `useDeferredValue` needed (no suspense query for filtered results)
- No `cause` check needed (loader only runs on enter/preload)
- `searchParams.*` serve directly as the debounced filter values

```tsx
// searchParams update when debouncedNavigate fires = already debounced
const filteredItems = useMemo(() => {
  let result = data.items
  if (searchParams.q) {
    result = result.filter((item) => item.name.includes(searchParams.q!))
  }
  return result
}, [data.items, searchParams.q])
```

## `useFilteredList` hook

**File:** `src/hooks/use-filtered-list.ts`

The `useFilteredList` hook encapsulates the full filtering pattern (local state, debounced navigate, deferred values) into a reusable abstraction. Server-side filtered list routes should use this hook instead of inlining the pattern.

```tsx
import { useFilteredList } from "~/hooks/use-filtered-list"

function RouteComponent() {
  const searchParams = Route.useSearch()
  const navigate = Route.useNavigate()

  const { filters, handleFiltersChange, queryParams } = useFilteredList({
    searchParams,
    navigate,
    filterFields: [
      { key: "q", type: "text", label: "search", placeholder: "search..." },
      { key: "tags", type: "multiselect", label: "tags", options: tagOptions },
    ],
  })

  return (
    <>
      <Filters
        filterFields={filterFields}
        filters={filters}
        onFiltersChange={handleFiltersChange}
      />
      <Suspense>
        <ItemsList queryParams={queryParams} />
      </Suspense>
    </>
  )
}
```

The hook returns:

| Value                 | Type                                              | Description                                       |
| --------------------- | ------------------------------------------------- | ------------------------------------------------- |
| `filterFields`        | `FilterField[]`                                   | Filter field definitions (passed through)         |
| `filters`             | `ActiveFilter[]`                                  | Current filter state for the `<Filters>` UI       |
| `handleFiltersChange` | `(next: ActiveFilter[]) => void`                  | Updates local state + triggers debounced navigate |
| `queryParams`         | `Record<string, string \| string[] \| undefined>` | Deferred params for the suspense query            |
| `operators`           | `Record<string, "contain" \| "equal">`            | Filter operator metadata                          |

## How `<Filters>` renders

Every list page uses the same one-line toolbar:

- A field with `type: "text"` renders as an always-visible search box. Its placeholder comes from `placeholder`, or "search...". Typing adds the filter with the field's default operator. Clearing the box (the × button or Escape) removes it.
- The "filters" button lists only the other fields. Their active filters render as chips (label, operator, value, ×) after the button.
- The bar never wraps. The search box shrinks to a minimum of `min-w-30`, and the button and chips scroll sideways when they run out of room. In `ContentHeaderRow`, the left side grows and the right side keeps its width.

## Canonical examples

| Route     | Type                       | File                          |
| --------- | -------------------------- | ----------------------------- |
| `/users`  | Server-side infinite query | `src/routes/users/index.tsx`  |
| `/posts`  | Server-side infinite query | `src/routes/posts/index.tsx`  |
| `/vault`  | Server-side infinite query | `src/routes/vault/index.tsx`  |
| `/tricks` | Client-side filtering      | `src/routes/tricks/index.tsx` |

## Linear-style list views (labs)

With the `linear-filters` lab on (the labs section of `/settings`), a list can render a
linear-style view instead of the pattern above. The flag-off page stays as it
is, with the same query keys and search params.

- **Engine** — `src/lib/list-view/engine.ts`. Pure functions: views, filter
  fields (text, enum and set) with operators, value counts, grouping, orders,
  property toggles, and the URL state (only what differs from the defaults).
- **Hook** — `useListView` in `src/hooks/use-list-view.ts`. Local state for
  instant feedback, and a URL write debounced by 200 ms. `useFilterHotkey`
  opens the visible filter menu on <kbd>F</kbd>.
- **Components** — `src/components/list-view/`. `ListViewHeader` (view tabs,
  filter button, display menu, actions, a phone toolbar and the filter
  tokens), `ListBody` (sticky group headers that fold, "show N more", grid
  layout, empty states) and `ListRow`.
- **A screen** — a config such as `tricksListConfig` in
  `src/lib/tricks/list-view.ts`, and a component such as
  `src/components/tricks/tricks-list-view.tsx`. The route spreads
  `listViewSearchSchema.shape` into its search schema and branches on
  `useLab("linear-filters")`. A loader reads the flag from
  `context.session.labs`.
- **Month groups** — `monthOf` in `src/lib/list-view/month.ts` gives a key
  such as "december 2026". It reads the UTC month, so the server and the
  browser render the same group.
- **Data** — a list view filters in memory, so it loads every row once. A
  screen adds a light "all" server function next to its paged one, and the
  route's `loaderDeps` keeps only the old fields, so the flag-off query keys
  do not change.
- **A paged list** — profile activity is too large to load at once, so it
  keeps its pages and filters on the server. The route puts the filters in
  `loaderDeps`, and the component turns them into server params
  (`activityTypesFromFilters` in `src/lib/users/activity-list-view.ts`). A
  field's `counts` gives the filter menu server totals, because the loaded
  pages hold only part of the list.
- **Smaller screens** — a screen may use only some of the pieces. Profile
  activity uses `ListFilterButton` and `ListFilterTokens` without
  `ListViewHeader`. A list with one non-text field opens the filter menu
  straight on its values. `ListFilterTokens` takes a `className` for an
  inline place.
- **Games** — the browse layouts (`src/routes/games/*/_browse.tsx`) show
  `PageHeader.Tabs` in their content row, so set and submission pages get no
  tabs. `PageHeader.Tab` takes `active` when the path alone cannot tell, such
  as the sius hub, which is the "active" tab. `RoundArchiveList` in
  `src/components/games/round-archive-list.tsx` lists archived rounds by year.
- **Toolbar** — `ListViewToolbar` is the same controls as an in-page row, for
  a page whose layout already renders the `PageHeader`, such as
  `/admin/queue` inside the admin shell. A second `PageHeader` would take
  over the mobile breadcrumbs.
- **View counts** — set `viewCounts: true` in the config to show the number
  of items next to each view tab, as `/admin/queue` does. `api.viewCount(id)`
  returns the number.
- **Day groups** — group by day in the visitor's time zone with
  `useTimeZone()` (`src/hooks/use-time-zone.ts`). It returns "UTC" during SSR
  and hydration, so server and client render the same groups.

| Screen                       | Config                                        | Data                                                               |
| ---------------------------- | --------------------------------------------- | ------------------------------------------------------------------ |
| `/tricks`                    | `src/lib/tricks/list-view.ts`                 | `tricks.graph`                                                     |
| `/posts`                     | `src/lib/posts/list-view.ts`                  | `posts.all`                                                        |
| `/vault`                     | `src/lib/utv/list-view.ts`                    | `utv.all`                                                          |
| `/users/$userId/videos`      | `src/lib/users/videos-list-view.ts`           | `users.allVideos`                                                  |
| `/users`                     | `src/lib/users/list-view.ts`                  | `users.directory`                                                  |
| `/notifications`             | `src/lib/notifications/list-view.ts`          | `notifications.grouped`                                            |
| `/admin/queue`               | `src/lib/admin/queue-list-view.ts`            | the six review queue queries                                       |
| `/games/rius`, `/games/sius` | `src/components/games/round-archive-list.tsx` | `games.rius.archived.summaries`, `games.sius.rounds.archived.list` |
| `/users/$userId/activity`    | `src/lib/users/activity-list-view.ts`         | `users.activity` (paged), `users.activityCounts`                   |
