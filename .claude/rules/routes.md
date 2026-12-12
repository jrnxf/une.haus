---
paths:
  - "src/routes/**/*.tsx"
---

## Route Pattern

Routes use a loader + suspense pattern:

```ts
// Loader pre-fetches data
loader: ({ context }) =>
  context.queryClient.ensureQueryData(domain.get.queryOptions())

// Component uses same query options
const { data } = useSuspenseQuery(domain.get.queryOptions())
```

### Loaders Must Await Data for SSR

**CRITICAL**: Route loaders must `await` data fetches for SSR to work. Without `await`, the server renders before data arrives, causing a loading flash instead of SSR content.

**Always use `ensure*` methods, never `prefetch*`:**

- `ensureQueryData` - for regular queries
- `ensureInfiniteQueryData` - for infinite/paginated queries

```ts
// Good - awaited ensure, SSR works
loader: async ({ context }) => {
  await context.queryClient.ensureQueryData(domain.get.queryOptions());
},

// Good - awaited ensure for infinite queries
loader: async ({ context, deps }) => {
  await context.queryClient.ensureInfiniteQueryData(
    domain.list.infiniteQueryOptions(deps),
  );
},

// Bad - prefetch doesn't guarantee data is ready
loader: ({ context }) => {
  context.queryClient.prefetchQuery(domain.get.queryOptions());
},
```
