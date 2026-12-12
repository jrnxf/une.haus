# Project Guidelines

Topic rules live in `.claude/rules/`. Each file loads only when you read a file that matches its `paths:` globs: design-system lint, spacing, UI copy and buttons, Base UI, routes and loaders, filtered lists, page header, peripherals, session invalidation, cache invalidation and database schema naming.

## Pre-commit

Always run `bun preflight` before committing. It runs lint, format check, typecheck, react-doctor (`bun doctor`, configured in `doctor.config.jsonc`), and all tests in parallel. Do not commit if preflight fails — fix the issues first.

## TypeScript Style

- Always use `type` instead of `interface` for type definitions
- Avoid `useEffect` - prefer derived state, event handlers, or keying components
- Never use non-null assertions (`!.`) - use safe alternatives like optional chaining with fallbacks, type narrowing, or early returns
- Use `Boolean(value)` instead of `!!value` for type coercion

## Library Organization (`src/lib/`)

Each feature domain follows a consistent structure:

```
src/lib/{domain}/
├── fns.ts      # Server functions using createServerFn() from TanStack Start
├── schemas.ts  # Zod schemas for input validation
├── hooks.ts    # React Query mutation hooks (optional)
└── index.ts    # Barrel export as facade object
```

The `index.ts` exports a facade object organizing all operations:

```ts
export const messages = {
  list: { fn: listMessagesServerFn, schema: listMessagesSchema, queryOptions: (data) => ... },
  create: { fn: createMessageServerFn, schema: createMessageSchema },
  // ...
};
```

## Fast Refresh Compatibility

Never mix React component exports and non-component exports (hooks, constants, contexts) in the same file. Vite's Fast Refresh requires a module to export **only** components or **only** non-components. Put hooks and contexts in a separate `-context.tsx` file.

```ts
// Good - components-only file
export function MobileNavProvider({ children }: { children: ReactNode }) { ... }
export function MobileNavTrigger() { ... }

// Good - separate file for hooks/context
// mobile-nav-context.tsx
export const MobileNavContext = createContext<(() => void) | null>(null);
export function useMobileNav() { ... }

// Bad - mixing hooks and components in one file breaks Fast Refresh
export function useMobileNav() { ... }
export function MobileNavProvider() { ... }
```

## Component Organization

Components are organized in domain-specific folders. **Do NOT use barrel files (`index.ts`) in `src/components/`** - always use direct imports:

```ts
// Good - direct imports

// Bad - barrel imports (do not use)
import { StatCard } from "~/components/stats"
import { ActivityChart } from "~/components/stats/activity-chart"
import { StatCard } from "~/components/stats/stat-card"
```

## Query Key Hierarchy

Query keys follow a dot-notation hierarchy matching the domain structure:

- `["stats.get"]` - Top-level stats
- `["games.rius.active.list"]` - Active RIU games
- `["games.rius.sets.get", data]` - Individual set with params
- `["messages", data]` - Messages with parent type/ID in data

## Documentation

When modifying code that has associated documentation in `docs/`, always update the docs to reflect changes. Keep documentation in sync with implementation.

Agent handoff documents live in `docs/handoffs/`, one dated file per handoff (`YYYY-MM-DD-topic.md`). When you finish items from a handoff, update its status section rather than writing a new file.

## Agent skills

### Issue tracker

Issues tracked in GitHub Issues (`jrnxf/une.haus`) via the `gh` CLI. External PRs are not a triage surface. See `docs/agents/issue-tracker.md`.

### Triage labels

Default label vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout (`CONTEXT.md` + `docs/adr/` at root). See `docs/agents/domain.md`.
