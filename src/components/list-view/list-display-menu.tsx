import { SlidersHorizontalIcon } from "lucide-react"

import { Button } from "~/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import { type ListLayout, NO_GROUPING } from "~/lib/list-view/engine"

import type { ListViewApi } from "~/hooks/use-list-view"

// The display menu: layout, grouping, order and which properties rows show.
export function ListDisplayButton<T>({
  api,
  compact = false,
}: {
  api: ListViewApi<T>
  // Icon only, for the phone toolbar.
  compact?: boolean
}) {
  const { config, state } = api
  const layouts = config.layouts ?? ["list"]
  const toggles = config.toggles.filter(
    (t) => !t.layout || t.layout === state.layout,
  )
  const hasNone = config.groups.some((g) => g.id === NO_GROUPING)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size={compact ? "icon-sm" : "sm"}
            aria-label="display"
          />
        }
      >
        <SlidersHorizontalIcon />
        {!compact && "display"}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {layouts.length > 1 && (
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel>layout</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={state.layout}
                onValueChange={(layout: ListLayout) => api.setLayout(layout)}
              >
                {layouts.map((layout) => (
                  <DropdownMenuRadioItem key={layout} value={layout}>
                    {layout}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuGroup>
          <DropdownMenuLabel>grouping</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={state.group}
            onValueChange={(group: string) => api.setGroup(group)}
          >
            {config.groups.map((g) => (
              <DropdownMenuRadioItem key={g.id} value={g.id}>
                {g.name}
              </DropdownMenuRadioItem>
            ))}
            {!hasNone && (
              <DropdownMenuRadioItem value={NO_GROUPING}>
                no grouping
              </DropdownMenuRadioItem>
            )}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>ordering</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={state.order}
            onValueChange={(order: string) => api.setOrder(order)}
          >
            {config.orders.map((o) => (
              <DropdownMenuRadioItem key={o.id} value={o.id}>
                {o.name}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        {toggles.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>show</DropdownMenuLabel>
              {toggles.map((t) => (
                <DropdownMenuCheckboxItem
                  key={t.id}
                  checked={api.shows(t.id)}
                  onCheckedChange={() => api.toggleShow(t.id)}
                >
                  {t.name}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuGroup>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
