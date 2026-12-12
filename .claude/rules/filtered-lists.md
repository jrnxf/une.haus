---
paths:
  - "src/routes/**/*.tsx"
  - "src/components/filters/**"
  - "src/hooks/use-filtered-list.ts"
  - "docs/filtering.md"
---

### Filtered Lists with Suspense

For pages with search/filter inputs that use `useSuspenseInfiniteQuery`, filter state uses **local React state** for instant feedback + **debounced `navigate({ replace: true })`** via TanStack Pacer to update the URL idiomatically through TanStack Router.

**Full docs:** `docs/filtering.md`

**Canonical examples:**

- `src/routes/users/index.tsx` — `<Filters>` component with text + multiselect
- `src/routes/posts/index.tsx` — `<Filters>` component with text + multiselect
- `src/routes/vault/index.tsx` — `<Filters>` component with text + multiselect
- `src/routes/tricks/index.tsx` — client-side filtering variant (no `loaderDeps`)

**The pattern has four layers:**

1. **`useState`** — local state for immediate input feedback (initialized from `Route.useSearch()`)
2. **`useDebouncedCallback`** (from `@tanstack/react-pacer`) — debounces `Route.useNavigate()` calls so the URL and `loaderDeps` only update after a wait period
3. **`useDeferredValue`** — wraps URL search params to prevent suspense flash
4. **`<Suspense>` boundary** — wraps the child component that uses `useSuspenseInfiniteQuery`, keeping filters visible during cold-cache loads

**Loader uses `cause` to avoid blocking on filter changes:**

```tsx
import { useDebouncedCallback } from "@tanstack/react-pacer"

export const Route = createFileRoute("/items/")({
  validateSearch: items.list.schema,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps, cause }) => {
    // "stay" = filter changed on same page — skip to avoid blocking rendering.
    // useDeferredValue + Suspense boundary handle client-side transitions.
    if (cause === "stay") return
    // "enter" / "preload" = navigation or hover intent — await for SSR
    await context.queryClient.ensureInfiniteQueryData(
      items.list.infiniteQueryOptions(deps),
    )
  },
  component: RouteComponent,
})

function RouteComponent() {
  const searchParams = Route.useSearch()
  const navigate = Route.useNavigate()

  // Local state for immediate feedback — NOT nuqs
  const [query, setQuery] = useState(searchParams.q ?? "")
  const [tags, setTags] = useState<string[]>(searchParams.tags ?? [])

  // Debounced navigate — updates URL (and loaderDeps) after wait period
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

  // useDeferredValue on URL search params — prevents suspense flash
  const deferredQ = useDeferredValue(searchParams.q)
  const deferredTags = useDeferredValue(searchParams.tags)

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
      <Suspense>
        <ItemsList queryParams={queryParams} />
      </Suspense>
    </>
  )
}

// Child component — Suspense boundary keeps filters visible during load
function ItemsList({ queryParams }: { queryParams: { q?: string; tags?: string[] } }) {
  const { data } = useSuspenseInfiniteQuery(
    domain.list.infiniteQueryOptions(queryParams),
  )
  // render list...
}
```

**Why local state, not nuqs?**

- nuqs with `shallow: false` triggers a TanStack Router navigation on every setter call — re-running `loaderDeps`, the async loader, and entering a pending state that disrupts the component tree (especially deep component trees like the `<Filters>` chip bar)
- nuqs with `shallow: true` avoids router navigation but still ties input value to URL serialization/deserialization on every keystroke, adding unnecessary overhead
- Plain `useState` gives instant feedback with zero overhead. The URL only needs to update after debounce, which `useDebouncedCallback` + `navigate({ replace: true })` handles idiomatically through TanStack Router

**Do NOT use nuqs `useQueryState` for text inputs on filtered list pages.** It causes page reloads / UI disruption because every keystroke either triggers a router navigation (`shallow: false`) or unnecessary URL serialization (`shallow: true`).
