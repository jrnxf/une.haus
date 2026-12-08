import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { useMemo, useState } from "react"

import {
  FlagCard,
  GlossaryCard,
  SubmissionCard,
  SuggestionCard,
  VaultCard,
  VideoCard,
} from "~/components/admin/review-items"
import {
  ListBody,
  ListRow,
  ListViewToolbar,
} from "~/components/list-view/list-view"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { useListView } from "~/hooks/use-list-view"
import {
  type QueueEntry,
  queueListConfig,
  waited,
} from "~/lib/admin/queue-list-view"
import {
  FLAG_ENTITY_LABELS,
  REVIEW_KIND_FILTER_LABELS,
  trickSuggestionReview,
  vaultSuggestionReview,
} from "~/lib/admin/review"
import { flagsDomain } from "~/lib/flags"
import { tricks } from "~/lib/tricks"
import { utv } from "~/lib/utv/core"

const route = getRouteApi("/_authed/admin/_shell/queue")

const changes = (fields: { label: string }[]) =>
  fields.length > 0
    ? `changes ${fields.map((f) => f.label).join(", ")}`
    : "no changes"

// Every pending item of every kind, as rows. The data and the query keys
// are the same as the card queue.
function useQueueEntries(): QueueEntry[] {
  const { data: submissions } = useSuspenseQuery(
    tricks.submissions.list.queryOptions({ status: "pending" }),
  )
  const { data: suggestions } = useSuspenseQuery(
    tricks.suggestions.list.queryOptions({ status: "pending" }),
  )
  const { data: videos } = useSuspenseQuery(
    tricks.videos.listPending.queryOptions(),
  )
  const { data: proposals } = useSuspenseQuery(
    tricks.glossary.proposals.list.queryOptions({ status: "pending" }),
  )
  const { data: vaultSuggestions } = useSuspenseQuery(
    utv.suggestions.list.queryOptions({ status: "pending" }),
  )
  const { data: flags } = useSuspenseQuery(flagsDomain.list.queryOptions())

  return useMemo(
    () => [
      ...submissions.map((s) => {
        const elements = s.elementAssignments.map((a) => a.element.name)
        return {
          kind: "submission" as const,
          id: s.id,
          createdAt: new Date(s.createdAt),
          from: s.submittedBy.name,
          title: s.name,
          note:
            elements.length > 0
              ? `new trick · ${elements.join(", ")}`
              : "new trick",
          card: <SubmissionCard submission={s} />,
        }
      }),
      ...suggestions.map((s) => ({
        kind: "suggestion" as const,
        id: s.id,
        createdAt: new Date(s.createdAt),
        from: s.submittedBy.name,
        title: s.trick.name,
        note: changes(
          trickSuggestionReview(s.trick, s.diff, s.addedRelationshipTargets)
            .fields,
        ),
        card: <SuggestionCard suggestion={s} />,
      })),
      ...videos.map((v) => ({
        kind: "video" as const,
        id: v.id,
        createdAt: new Date(v.createdAt),
        from: v.submittedBy.name,
        title: v.trick.name,
        note: "video for trick",
        card: <VideoCard video={v} />,
      })),
      ...proposals.map((p) => ({
        kind: "glossary" as const,
        id: p.id,
        createdAt: new Date(p.createdAt),
        from: p.submittedBy.name,
        title: p.name,
        note: `${p.action} ${p.type}`,
        card: <GlossaryCard proposal={p} />,
      })),
      ...vaultSuggestions.map((s) => ({
        kind: "vault" as const,
        id: s.id,
        createdAt: new Date(s.createdAt),
        from: s.submittedBy.name,
        title: s.utvVideo.title || s.utvVideo.legacyTitle || "untitled",
        note: changes(vaultSuggestionReview(s.utvVideo, s.diff).fields),
        card: <VaultCard suggestion={s} />,
      })),
      ...flags.map((f) => ({
        kind: "flag" as const,
        id: f.id,
        createdAt: new Date(f.createdAt),
        from: f.user.name,
        title: FLAG_ENTITY_LABELS[f.entityType],
        note: `reason: ${f.reason}`,
        card: <FlagCard flag={f} />,
      })),
    ],
    [submissions, suggestions, videos, proposals, vaultSuggestions, flags],
  )
}

// The admin review queue with the linear-style filters lab on. A row opens
// its review card in place, so every action of the card queue stays.
export function QueueListView() {
  const items = useQueueEntries()
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set())
  const [mountedAt] = useState(() => Date.now())

  // Waiting times count from the time the page mounted, or from the newest
  // item if that is later.
  const newest = items.reduce(
    (m, item) => Math.max(m, item.createdAt.getTime()),
    0,
  )
  const now = useMemo(
    () => new Date(Math.max(mountedAt, newest)),
    [mountedAt, newest],
  )
  const config = useMemo(() => queueListConfig({ now }), [now])

  const api = useListView({
    config,
    items,
    search,
    onSearchChange: (next) =>
      navigate({ search: (prev) => ({ ...prev, ...next }), replace: true }),
  })

  const toggle = (key: string) => {
    const next = new Set(open)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setOpen(next)
  }

  return (
    <>
      <ListViewToolbar api={api} />
      <ListBody
        api={api}
        itemKey={(item) => `${item.kind}-${item.id}`}
        renderRow={(item) => {
          const key = `${item.kind}-${item.id}`
          const expanded = open.has(key)
          return (
            <>
              <ListRow>
                <span className="hidden w-24 shrink-0 sm:block">
                  <Badge variant="secondary">
                    {REVIEW_KIND_FILTER_LABELS[item.kind]}
                  </Badge>
                </span>
                <span className="min-w-0 flex-1 truncate font-medium sm:w-56 sm:flex-none sm:shrink-0">
                  {item.title}
                </span>
                <span className="text-muted-foreground hidden min-w-0 flex-1 truncate sm:block">
                  {api.shows("details") ? item.note : null}
                </span>
                <span className="text-muted-foreground hidden shrink-0 whitespace-nowrap md:block">
                  {item.from}
                  {api.shows("age") ? ` · ${waited(item.createdAt, now)}` : ""}
                </span>
                <Button
                  variant={expanded ? "secondary" : "outline"}
                  size="sm"
                  aria-expanded={expanded}
                  onClick={() => toggle(key)}
                >
                  review
                </Button>
              </ListRow>
              {expanded && <div className="border-b p-4">{item.card}</div>}
            </>
          )
        }}
      />
    </>
  )
}
