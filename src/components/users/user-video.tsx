import { Link } from "@tanstack/react-router"
import {
  ArrowUpRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlayIcon,
} from "lucide-react"

import { Button } from "~/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "~/components/ui/dialog"
import { RelativeTimeCard } from "~/components/ui/relative-time-card"
import { VideoPlayer, VideoPreload } from "~/components/video-player"
import { getMuxPoster } from "~/lib/mux/poster"
import { getVideoSource } from "~/lib/users/video-source"

import type { UserVideoItem } from "~/lib/users"

// One video in a rider's video gallery: a poster that opens the player, and
// a link to where the video lives.
export function UserVideoCard({
  item,
  onOpen,
}: {
  item: UserVideoItem
  onOpen: () => void
}) {
  const { label, url } = getVideoSource(item)

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={onOpen}
        className="group bg-muted relative aspect-video w-full cursor-pointer overflow-clip rounded-md"
      >
        <img
          src={getMuxPoster({ playbackId: item.playbackId, width: 640 })}
          alt={label}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.015]"
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="rounded-full bg-black/50 p-3 backdrop-blur-xs transition-transform duration-300 ease-out group-hover:scale-[1.03]">
            <PlayIcon className="size-5 fill-white text-white" />
          </div>
        </div>
      </button>
      <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs sm:flex-nowrap">
        <Link
          to={url}
          className="text-muted-foreground hover:text-foreground flex min-w-0 items-center gap-1 transition-colors"
        >
          <span className="truncate">{label}</span>
          <ArrowUpRightIcon className="size-3.5 shrink-0" />
        </Link>
        <span className="shrink-0 whitespace-nowrap">
          <RelativeTimeCard date={item.createdAt} variant="muted" />
        </span>
      </div>
    </div>
  )
}

// The player for a rider's videos. It plays the next video when one ends.
export function UserVideoDialog({
  item,
  position,
  upcoming,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onClose,
}: {
  item: UserVideoItem | null
  // Such as "3 / 12".
  position: string
  // The next videos, buffered so advancing has no loading gap.
  upcoming: UserVideoItem[]
  canPrev: boolean
  canNext: boolean
  onPrev: () => void
  onNext: () => void
  onClose: () => void
}) {
  return (
    <Dialog
      open={item !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="gap-4 p-4 sm:max-w-4xl">
        {item && (
          <>
            <div className="flex min-w-0 items-center pr-8">
              <DialogTitle className="min-w-0 text-sm font-medium">
                <Link
                  to={getVideoSource(item).url}
                  className="flex min-w-0 items-center gap-1 hover:underline"
                >
                  <span className="truncate">{getVideoSource(item).label}</span>
                  <ArrowUpRightIcon className="size-3.5 shrink-0" />
                </Link>
              </DialogTitle>
            </div>

            {/* One persistent player (no remount key): the element keeps its
                user-gesture activation, so chained autoplay isn't blocked */}
            <VideoPlayer
              playbackId={item.playbackId}
              autoPlay
              onEnded={onNext}
              showPoster={false}
              className="rounded-md bg-black"
            />

            {upcoming.map((next) => (
              <VideoPreload
                key={next.playbackId}
                playbackId={next.playbackId}
              />
            ))}

            <div className="flex items-center justify-between gap-2">
              <Button
                variant="secondary"
                size="icon"
                disabled={!canPrev}
                onClick={onPrev}
              >
                <ChevronLeftIcon className="size-4" />
                <span className="sr-only">previous video</span>
              </Button>
              <div className="text-muted-foreground flex items-center gap-2 text-xs">
                <span>{position}</span>
                <RelativeTimeCard date={item.createdAt} variant="muted" />
              </div>
              <Button
                variant="secondary"
                size="icon"
                disabled={!canNext}
                onClick={onNext}
              >
                <ChevronRightIcon className="size-4" />
                <span className="sr-only">next video</span>
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
