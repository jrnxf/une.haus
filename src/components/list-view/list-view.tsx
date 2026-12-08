import { useRender } from "@base-ui/react/use-render"
import { ChevronDownIcon } from "lucide-react"
import { type ReactElement, type ReactNode } from "react"

import { ListDisplayButton } from "~/components/list-view/list-display-menu"
import { ListFilterButton } from "~/components/list-view/list-filter-menu"
import { ListFilterTokens } from "~/components/list-view/list-filter-tokens"
import { PageHeader } from "~/components/page-header"
import { Button } from "~/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "~/components/ui/empty"
import { type ListViewApi, useFilterHotkey } from "~/hooks/use-list-view"
import { type ListGroup } from "~/lib/list-view/engine"
import { cn } from "~/lib/utils"

// The saved views as small tabs. A list with one view shows none.
function ListViewTabs<T>({ api }: { api: ListViewApi<T> }) {
  if (api.config.views.length < 2) return null
  return (
    <nav
      aria-label="views"
      className="flex min-w-0 [scrollbar-width:none] gap-1 overflow-x-auto"
    >
      {api.config.views.map((view) => {
        const active = api.state.view === view.id
        return (
          <button
            key={view.id}
            type="button"
            aria-pressed={active}
            onClick={() => api.setView(view.id)}
            className={
              active
                ? "bg-secondary text-foreground shrink-0 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap transition-colors"
                : "text-muted-foreground hover:bg-muted/70 hover:text-foreground shrink-0 rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap transition-colors"
            }
          >
            {view.name}
            {api.config.viewCounts && (
              <span className="text-muted-foreground ml-1 font-normal tabular-nums">
                {api.viewCount(view.id)}
              </span>
            )}
          </button>
        )
      })}
    </nav>
  )
}

// The saved views as a menu, for the phone toolbar, where tabs do not fit.
function ListViewMenu<T>({ api }: { api: ListViewApi<T> }) {
  const views = api.config.views
  if (views.length < 2) return null
  const current = views.find((v) => v.id === api.state.view) ?? views[0]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="view"
        className="focus-visible:ring-ring/50 aria-expanded:text-muted-foreground flex h-8 max-w-full items-center gap-1 rounded-md text-sm font-medium outline-none focus-visible:ring-3"
      >
        <span className="truncate">{current?.name}</span>
        <ChevronDownIcon className="text-muted-foreground size-3 shrink-0" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuRadioGroup
          value={api.state.view}
          onValueChange={(view: string) => api.setView(view)}
        >
          {views.map((view) => (
            <DropdownMenuRadioItem key={view.id} value={view.id}>
              {view.name}
              {api.config.viewCounts && (
                <span className="text-muted-foreground tabular-nums">
                  {api.viewCount(view.id)}
                </span>
              )}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// The page header of a list (breadcrumbs, views, filter, display and the
// page actions), the same controls in a toolbar row on phones, where the
// page header is hidden, and the filter tokens under both.
export function ListViewHeader<T>({
  api,
  breadcrumbs,
  actions,
}: {
  api: ListViewApi<T>
  breadcrumbs: ReactElement
  actions?: ReactNode
}) {
  useFilterHotkey()
  return (
    <>
      <PageHeader>
        {breadcrumbs}
        <div className="ml-2 min-w-0">
          <ListViewTabs api={api} />
        </div>
        <PageHeader.Right>
          <ListFilterButton api={api} />
          <ListDisplayButton api={api} />
          {actions}
        </PageHeader.Right>
      </PageHeader>
      <div className="flex items-center gap-2 border-b px-4 py-2 md:hidden">
        <div className="min-w-0 flex-1">
          <ListViewMenu api={api} />
        </div>
        <ListFilterButton api={api} />
        <ListDisplayButton api={api} compact />
        {actions}
      </div>
      <ListFilterTokens api={api} />
    </>
  )
}

// The list controls as a row at the top of the page, for a page whose
// layout already renders the page header (such as the admin area): views,
// filter, display and the page actions, then the filter tokens.
export function ListViewToolbar<T>({
  api,
  actions,
}: {
  api: ListViewApi<T>
  actions?: ReactNode
}) {
  useFilterHotkey()
  return (
    <>
      <div className="flex items-center gap-2 border-b px-4 py-2">
        <div className="hidden min-w-0 flex-1 md:block">
          <ListViewTabs api={api} />
        </div>
        <div className="min-w-0 flex-1 md:hidden">
          <ListViewMenu api={api} />
        </div>
        <ListFilterButton api={api} />
        <span className="hidden md:contents">
          <ListDisplayButton api={api} />
        </span>
        <span className="contents md:hidden">
          <ListDisplayButton api={api} compact />
        </span>
        {actions}
      </div>
      <ListFilterTokens api={api} />
    </>
  )
}

// One row of a list. Pass a Link as `render` to make the row a link.
export function ListRow({
  render,
  tall = false,
  children,
}: {
  render?: ReactElement
  // Top-aligned with more padding, for rows with more than one line.
  tall?: boolean
  children: ReactNode
}) {
  return useRender({
    render: render ?? <div />,
    props: {
      className: cn(
        "hover:bg-card-2 flex min-h-9 min-w-0 gap-2 border-b px-4 text-xs group-data-grouped/list:pl-8",
        tall ? "items-start py-2" : "items-center py-1",
      ),
      children,
    },
  })
}

// The list body: groups with sticky headers that fold and show counts, a
// "show N more" row per group, a grid layout, and the empty states.
export function ListBody<T>({
  api,
  itemKey,
  renderRow,
  renderCard,
}: {
  api: ListViewApi<T>
  itemKey: (item: T) => string | number
  renderRow: (item: T) => ReactNode
  renderCard?: (item: T) => ReactNode
}) {
  const { config, state } = api
  if (api.visible.length === 0) {
    const view = config.views.find((v) => v.id === state.view)
    const filtered = api.base.length > 0
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>
            {filtered
              ? `no ${config.noun} match these filters`
              : (view?.empty ?? `no ${config.noun} yet`)}
          </EmptyTitle>
          {filtered && (
            <EmptyDescription>
              remove a filter, or try another view
            </EmptyDescription>
          )}
        </EmptyHeader>
        {state.filters.length > 0 && (
          <Button variant="secondary" size="sm" onClick={api.clearFilters}>
            clear
          </Button>
        )}
      </Empty>
    )
  }

  const grid = state.layout === "grid" && renderCard !== undefined
  const cap = config.cap ?? 60
  const items = (key: string, list: T[]) => {
    const shown = api.isExpanded(key) ? list : list.slice(0, cap)
    const more = list.length - shown.length
    return (
      <>
        {grid ? (
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-4">
            {shown.map((item) => (
              <div key={itemKey(item)} className="min-w-0">
                {renderCard(item)}
              </div>
            ))}
          </div>
        ) : (
          shown.map((item) => <div key={itemKey(item)}>{renderRow(item)}</div>)
        )}
        {more > 0 && (
          <button
            type="button"
            onClick={() => api.expand(key)}
            className="text-muted-foreground hover:bg-card-2 hover:text-foreground h-8 w-full border-b text-xs"
          >
            show {more} more
          </button>
        )}
      </>
    )
  }

  if (!api.groups) {
    return <div className="group/list">{items("", api.visible)}</div>
  }

  return (
    <div className="group/list" data-grouped="">
      {api.groups.map((group) => (
        <GroupSection
          key={group.key}
          group={group}
          folded={api.isFolded(group.key)}
          extra={config.groupExtra?.(group.items, {
            group: state.group,
            shows: api.shows,
          })}
          onFold={() => api.toggleFold(group.key)}
        >
          {items(group.key, group.items)}
        </GroupSection>
      ))}
    </div>
  )
}

function GroupSection<T>({
  group,
  folded,
  extra,
  onFold,
  children,
}: {
  group: ListGroup<T>
  folded: boolean
  extra?: string | null
  onFold: () => void
  children: ReactNode
}) {
  return (
    <section>
      <button
        type="button"
        aria-expanded={!folded}
        onClick={onFold}
        className="bg-table-header hover:bg-secondary sticky top-0 z-10 flex h-9 w-full items-center gap-2 border-b px-4 text-left text-xs font-medium md:top-(--header-height)"
      >
        <ChevronDownIcon
          className={cn(
            "text-muted-foreground size-3 transition-transform",
            folded && "-rotate-90",
          )}
        />
        <span className="truncate">{group.label}</span>
        <span className="text-muted-foreground font-normal tabular-nums">
          {group.items.length}
        </span>
        {extra && (
          <span className="text-muted-foreground ml-auto font-normal whitespace-nowrap tabular-nums">
            {extra}
          </span>
        )}
      </button>
      {!folded && children}
    </section>
  )
}
