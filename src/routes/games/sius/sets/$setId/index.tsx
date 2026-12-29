import { useSuspenseQuery } from "@tanstack/react-query"
import { createFileRoute, Link, redirect } from "@tanstack/react-router"
import { ArrowDownIcon, ArrowUpIcon, InfoIcon } from "lucide-react"
import { useState } from "react"
import { z } from "zod"

import { TrickLine } from "~/components/games/sius/trick-line"
import { LikesButtonGroup } from "~/components/likes-button-group"
import { Tray, TrayContent, TrayTitle } from "~/components/tray"
import { Button } from "~/components/ui/button"
import { Card, CardContent } from "~/components/ui/card"
import { DropdownMenuItem } from "~/components/ui/dropdown-menu"
import { Metaline } from "~/components/ui/metaline"
import { RelativeTimeCard } from "~/components/ui/relative-time-card"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "~/components/ui/tooltip"
import { VideoPlayer } from "~/components/video-player"
import { games } from "~/lib/games"
import { useDeleteSet } from "~/lib/games/sius/hooks"
import { invariant } from "~/lib/invariant"
import { messages } from "~/lib/messages"
import { useCreateMessage } from "~/lib/messages/hooks"
import { getMuxPoster } from "~/lib/mux/poster"
import { parsePathParams } from "~/lib/path-params"
import { useLikeUnlikeRecord } from "~/lib/reactions/hooks"
import { seo } from "~/lib/seo"
import { useSessionUser } from "~/lib/session/hooks"
import { session } from "~/lib/session/index"
import { CollapsibleMessages } from "~/views/collapsible-messages"
import { DetailActionsMenu } from "~/views/detail-actions-menu"
import { DetailHeader } from "~/views/detail-header"

const parseParams = parsePathParams(
  z.object({
    setId: z.coerce.number(),
  }),
)

export const Route = createFileRoute("/games/sius/sets/$setId/")({
  component: RouteComponent,
  params: {
    parse: parseParams,
  },
  loader: async ({ context, params: { setId }, preload }) => {
    try {
      const set = await context.queryClient.ensureQueryData(
        games.sius.sets.get.queryOptions({ setId }),
      )
      await context.queryClient.ensureQueryData(
        messages.list.queryOptions({ type: "siuSet", id: setId }),
      )
      await context.queryClient.ensureQueryData(
        games.sius.sets.line.queryOptions({ setId }),
      )
      return { set }
    } catch {
      // Only show flash message on actual navigation, not preload
      if (!preload) {
        await session.flash.set.fn({
          data: { type: "error", message: "set not found" },
        })
      }
      throw redirect({ to: "/games/sius" })
    }
  },
  head: ({ loaderData }) => {
    const set = loaderData?.set
    if (!set) return {}

    const image = getMuxPoster({
      playbackId: set.video?.playbackId,
      width: 1200,
      format: "jpg",
    })

    return seo({
      title: set.name,
      description: "Stack It Up set on une.haus",
      path: `/games/sius/sets/${set.id}`,
      image,
      card: image ? "summary_large_image" : "summary",
    })
  },
})

function RouteComponent() {
  const { setId } = Route.useParams()

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4">
      <SetView setId={setId} />
    </div>
  )
}

function SetView({ setId }: { setId: number }) {
  const { data: set } = useSuspenseQuery(
    games.sius.sets.get.queryOptions({ setId }),
  )
  const { data: line } = useSuspenseQuery(
    games.sius.sets.line.queryOptions({ setId }),
  )

  invariant(set, "Set not found")

  const record = { type: "siuSet" as const, id: setId }
  const messagesQuery = useSuspenseQuery(messages.list.queryOptions(record))
  const createMessage = useCreateMessage(record)
  const deleteSet = useDeleteSet()
  const sessionUser = useSessionUser()
  const isOwner = set.user.id === sessionUser?.id
  const isDeleted = Boolean(set.deletedAt)

  const authUserLiked = set.likes.some(
    (like: { user: { id: number } }) => like.user.id === sessionUser?.id,
  )

  const likeUnlike = useLikeUnlikeRecord({
    record,
    authUserLiked,
  })

  // Deleted set: show minimal placeholder
  if (isDeleted) {
    return (
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-muted-foreground text-2xl font-semibold">
              this set was deleted
            </h1>
            <Metaline
              parts={[
                `#${set.position}`,
                <RelativeTimeCard
                  key="created-at"
                  date={set.createdAt}
                  variant="muted"
                />,
              ]}
            />
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {set.childSet && <NextSetButton setId={set.childSet.id} />}
            {set.parentSet && <PreviousSetButton setId={set.parentSet.id} />}
          </div>
        </div>
      </div>
    )
  }

  const isLatest = set.isLatest
  const landedTricks = line.toReversed()

  // Can add set if: user logged in, round active, not own set, is latest
  const canAddSet =
    sessionUser && set.siu.status === "active" && !isOwner && isLatest

  // Can delete if: owner and not already deleted
  const canDelete = isOwner

  return (
    <div className="space-y-6">
      {/* Header */}
      <DetailHeader>
        <DetailHeader.Title
          meta={[
            <Link
              key="author"
              to="/users/$userId"
              params={{ userId: set.user.id }}
              className="hover:underline"
            >
              {set.user.name}
            </Link>,
            `#${set.position}`,
            <RelativeTimeCard
              key="created-at"
              date={set.createdAt}
              variant="muted"
            />,
          ]}
        >
          {set.name}
        </DetailHeader.Title>
        <DetailHeader.Actions>
          {set.childSet && <NextSetButton setId={set.childSet.id} />}
          {set.parentSet && <PreviousSetButton setId={set.parentSet.id} />}
          <LikesButtonGroup
            users={set.likes.map(
              (l: {
                user: { id: number; name: string; avatarId: string | null }
              }) => l.user,
            )}
            authUserLiked={authUserLiked}
            onLikeUnlike={sessionUser ? likeUnlike.mutate : undefined}
          />
          <SetActionsMenu
            set={set}
            isOwner={isOwner}
            canFlag={Boolean(sessionUser && !isOwner)}
            canDelete={canDelete}
            landedTricks={landedTricks}
            onDelete={() => deleteSet.mutate({ data: { setId: set.id } })}
          />
        </DetailHeader.Actions>
      </DetailHeader>

      {/* Video */}
      {set.video?.playbackId && (
        <VideoPlayer playbackId={set.video.playbackId} />
      )}

      {/* Actions */}
      {canAddSet && (
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/games/sius/$siuId/upload" params={{ siuId: set.siu.id }}>
              upload
            </Link>
          </Button>
        </div>
      )}

      {/* Messages */}
      <CollapsibleMessages
        record={record}
        messages={messagesQuery.data.messages}
        onCreateMessage={(content) => createMessage.mutate(content)}
      />
    </div>
  )
}

function NextSetButton({ setId }: { setId: number }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button size="icon-sm" variant="outline" asChild aria-label="next set">
          <Link
            to="/games/sius/sets/$setId"
            params={{ setId }}
            aria-label="next set"
          >
            <ArrowUpIcon className="size-4" />
          </Link>
        </Button>
      </TooltipTrigger>
      <TooltipContent>next</TooltipContent>
    </Tooltip>
  )
}

function PreviousSetButton({ setId }: { setId: number }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          size="icon-sm"
          variant="outline"
          asChild
          aria-label="previous set"
        >
          <Link
            to="/games/sius/sets/$setId"
            params={{ setId }}
            aria-label="previous set"
          >
            <ArrowDownIcon className="size-4" />
          </Link>
        </Button>
      </TooltipTrigger>
      <TooltipContent>previous</TooltipContent>
    </Tooltip>
  )
}

function SetActionsMenu({
  set,
  isOwner,
  canFlag,
  canDelete,
  landedTricks,
  onDelete,
}: {
  set: { id: number }
  isOwner: boolean
  canFlag: boolean
  canDelete: boolean
  landedTricks: {
    id: number
    name: string
    position: number
    user: { id: number; name: string }
  }[]
  onDelete: () => void
}) {
  const [stackInfoOpen, setStackInfoOpen] = useState(false)

  return (
    <>
      <DetailActionsMenu
        flag={canFlag ? { entityType: "siuSet", entityId: set.id } : undefined}
        edit={
          isOwner ? (
            <Link
              to="/games/sius/sets/$setId/edit"
              params={{ setId: set.id }}
              aria-label="edit"
            />
          ) : undefined
        }
        onDelete={canDelete ? { noun: "set", run: onDelete } : undefined}
        leadingItems={
          landedTricks.length > 0 ? (
            <DropdownMenuItem onClick={() => setStackInfoOpen(true)}>
              <InfoIcon />
              info
            </DropdownMenuItem>
          ) : undefined
        }
      />

      {landedTricks.length > 0 && (
        <Tray open={stackInfoOpen} onOpenChange={setStackInfoOpen}>
          <TrayContent className="space-y-3" dialogClassName="max-w-2xl">
            <TrayTitle>stack info</TrayTitle>
            <Card>
              <CardContent>
                <TrickLine tricks={landedTricks} />
              </CardContent>
            </Card>
          </TrayContent>
        </Tray>
      )}
    </>
  )
}
