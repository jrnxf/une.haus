---
paths:
  - "src/routes/**/*.tsx"
  - "src/components/page-header.tsx"
---

## Page Header System

Every route renders a `<PageHeader>` compound component that displays the sticky header bar with sidebar trigger, breadcrumbs, tabs, actions, and search. All header content is declared as JSX children — no external stores, context, or `staticData`.

**Key file:** `src/components/page-header.tsx`

### Usage

```tsx
// Minimal — just sidebar trigger + search
<PageHeader />

// With breadcrumbs
<PageHeader>
  <PageHeader.Breadcrumbs>
    <PageHeader.Crumb to="/tricks">tricks</PageHeader.Crumb>
    <PageHeader.Crumb>{trickId}</PageHeader.Crumb>
  </PageHeader.Breadcrumbs>
</PageHeader>

// With breadcrumbs and right-aligned actions
<PageHeader>
  <PageHeader.Breadcrumbs>
    <PageHeader.Crumb>tricks</PageHeader.Crumb>
  </PageHeader.Breadcrumbs>
  <PageHeader.Right>
    <PageHeader.Actions>
      <Button asChild><Link to="/tricks/create">Create</Link></Button>
    </PageHeader.Actions>
  </PageHeader.Right>
</PageHeader>

// With breadcrumbs, tabs, and actions
<PageHeader>
  <PageHeader.Breadcrumbs>
    <PageHeader.Crumb>tricks</PageHeader.Crumb>
  </PageHeader.Breadcrumbs>
  <PageHeader.Right>
    <PageHeader.Tabs>
      <PageHeader.Tab to="/tricks">list</PageHeader.Tab>
      <PageHeader.Tab to="/tricks/graph">graph</PageHeader.Tab>
    </PageHeader.Tabs>
    <PageHeader.Actions>
      <Button asChild><Link to="/tricks/create">Create</Link></Button>
    </PageHeader.Actions>
  </PageHeader.Right>
</PageHeader>
```

### Compound Component API

- `<PageHeader.Breadcrumbs>` — wrapper for crumbs (includes divider after sidebar trigger)
- `<PageHeader.Crumb to="/path">label</PageHeader.Crumb>` — link crumb (has `to`) or current page (no `to`)
- `<PageHeader.Crumb icon={Icon}>label</PageHeader.Crumb>` — optional icon
- `<PageHeader.Right>` — right-aligned container (`ml-auto`), wraps tabs and/or actions
- `<PageHeader.Tabs>` — wrapper for tab links
- `<PageHeader.Tab to="/path" icon={Icon}>label</PageHeader.Tab>` — tab link, active state derived from `useLocation()`
- `<PageHeader.Actions>` — fragment wrapper for action buttons

### Breadcrumb Depth

| Route Type                       | Breadcrumbs        | Example                      |
| -------------------------------- | ------------------ | ---------------------------- |
| Standalone (home, shop, privacy) | None               | Minimal header               |
| Hub pages (`/games`, `/vault`)   | 1 crumb (non-link) | `games`                      |
| Sub-sections (`/tricks/create`)  | 2 crumbs           | `tricks > create`            |
| Detail pages (`/vault/$videoId`) | 2 crumbs           | `vault > video title`        |
| Deep detail (`/vault/$id/edit`)  | 3 crumbs           | `vault > video title > edit` |

### Rules

- Every route must render `<PageHeader>` (provides sidebar trigger + search)
- The last `<PageHeader.Crumb>` (without `to` prop) represents the current page
- Layout routes render `<PageHeader>` with breadcrumbs; child routes inside layouts do NOT render their own `<PageHeader>` (avoids duplicate headers)
- Reach for pathless browse layouts when a section has shared navigation chrome for list/browse pages but detail pages should start directly with their own content. Example: `/games/*/route.tsx` renders the shared breadcrumb header, while `/games/*/_browse.tsx` owns browse-only controls like active/archived tabs, game selectors, and archive pickers.
- Do not put browse-only controls in the top-level game layout if set/submission/detail routes live under the same URL subtree. Detail routes should inherit the shared breadcrumb shell, not the browse controls.
- Dynamic breadcrumb labels use the route param ID directly: `<PageHeader.Crumb>{trickId}</PageHeader.Crumb>`
