import { useSuspenseQuery } from "@tanstack/react-query"
import { ArrowLeftRightIcon } from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useHotkeys } from "react-hotkeys-hook"

import { CountdownDisplay } from "~/components/tourney/countdown-display"
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar"
import { Button } from "~/components/ui/button"
import {
  playPauseTransition,
  type TimerPhase,
  type TimerSide,
} from "~/lib/tourney/split-timer-machine"
import { users as usersApi } from "~/lib/users"
import { cn } from "~/lib/utils"

import type { ResolvedRiderEntry } from "~/lib/tourney/bracket"

type TimerData = {
  state: TimerPhase
  timeRemaining: number
}

function initialTimers(seconds: number): Record<TimerSide, TimerData> {
  return {
    1: { state: "idle", timeRemaining: seconds * 1000 },
    2: { state: "idle", timeRemaining: seconds * 1000 },
  }
}

export type TimerSyncEvent =
  | { type: "start"; side: 1 | 2; duration: number; otherRemaining: number }
  | { type: "reset" }
  | { type: "swap"; swapped: boolean }

type SplitTimerProps = {
  rider1?: ResolvedRiderEntry
  rider2?: ResolvedRiderEntry
  time: number
  onSync?: (event: TimerSyncEvent) => void
  onClose?: () => void
}

export function SplitTimer({
  rider1,
  rider2,
  time: initialSeconds,
  onSync,
  onClose,
}: SplitTimerProps) {
  const [swapped, setSwapped] = useState(false)
  const [timers, setTimers] = useState(() => initialTimers(initialSeconds))
  const timer1 = timers[1]
  const timer2 = timers[2]

  // Fetch user data to get avatars
  const { data: allUsers } = useSuspenseQuery(usersApi.all.queryOptions())

  // Create a map for quick user lookup
  const usersMap = useMemo(() => {
    const map = new Map<
      number,
      { id: number; name: string; avatarId: string | null }
    >()
    for (const user of allUsers) {
      map.set(user.id, user)
    }
    return map
  }, [allUsers])

  // Get full user data for riders
  const user1 = rider1?.userId ? usersMap.get(rider1.userId) : null
  const user2 = rider2?.userId ? usersMap.get(rider2.userId) : null

  // Display data based on swap state
  const leftRider = swapped ? rider2 : rider1
  const rightRider = swapped ? rider1 : rider2
  const leftUser = swapped ? user2 : user1
  const rightUser = swapped ? user1 : user2
  const leftName = leftUser?.name ?? leftRider?.name ?? null
  const rightName = rightUser?.name ?? rightRider?.name ?? null
  const leftTimer = swapped ? timer2 : timer1
  const rightTimer = swapped ? timer1 : timer2

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const lastTickRef = useRef<number>(0)
  const containerRef = useRef<HTMLDivElement>(null)

  const onSyncRef = useRef(onSync)
  onSyncRef.current = onSync

  const clearTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }, [])

  const startTimerLoop = useCallback(
    (which: TimerSide) => {
      clearTimer()
      lastTickRef.current = Date.now()

      intervalRef.current = setInterval(() => {
        const now = Date.now()
        const delta = now - lastTickRef.current
        lastTickRef.current = now

        setTimers((prev) => {
          const next = prev[which].timeRemaining - delta
          if (next <= 0) {
            clearTimer()
            return { ...prev, [which]: { state: "finished", timeRemaining: 0 } }
          }
          return { ...prev, [which]: { state: "running", timeRemaining: next } }
        })
      }, 16)
    },
    [clearTimer],
  )

  const reset = useCallback(() => {
    clearTimer()
    setTimers(initialTimers(initialSeconds))
    onSyncRef.current?.({ type: "reset" })
  }, [clearTimer, initialSeconds])

  const handlePlayPause = useCallback(() => {
    const transition = playPauseTransition(
      { 1: timers[1].state, 2: timers[2].state },
      swapped ? 2 : 1,
    )

    if (transition.type === "reset") {
      reset()
      return
    }

    const { pause, start } = transition
    if (pause === null && start === null) return

    clearTimer()
    setTimers((prev) => {
      const next = { ...prev }
      if (pause !== null) next[pause] = { ...prev[pause], state: "paused" }
      if (start !== null) next[start] = { ...prev[start], state: "running" }
      return next
    })

    if (start !== null) {
      const other: TimerSide = start === 1 ? 2 : 1
      startTimerLoop(start)
      onSyncRef.current?.({
        type: "start",
        side: start,
        duration: timers[start].timeRemaining / 1000,
        otherRemaining: timers[other].timeRemaining,
      })
    }
  }, [swapped, timers, clearTimer, startTimerLoop, reset])

  useHotkeys("space", handlePlayPause)
  useHotkeys("r", reset)
  useHotkeys("b", () => onClose?.())

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [])

  const bothIdle = timer1.state === "idle" && timer2.state === "idle"

  return (
    <div ref={containerRef} className="bg-background flex h-full flex-col">
      {/* Split Timers */}
      <div className="relative flex grow flex-col md:flex-row">
        {/* Vertical divider (desktop) */}
        <div className="bg-border absolute top-0 bottom-0 left-1/2 hidden w-px md:block" />

        {/* Swap button - centered, hidden once battle started */}
        {(leftRider || rightRider) && bothIdle && (
          <div className="absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 md:top-4 md:translate-y-0">
            <Button
              variant="secondary"
              size="icon-sm"
              onClick={() =>
                setSwapped((s) => {
                  const next = !s
                  onSyncRef.current?.({ type: "swap", swapped: next })
                  return next
                })
              }
              aria-label="swap sides"
            >
              <ArrowLeftRightIcon className="size-3.5 rotate-90 md:rotate-0" />
            </Button>
          </div>
        )}

        {/* Left Timer */}
        <div
          className={cn(
            "relative flex flex-1 flex-col items-center justify-center transition-colors duration-200",
            leftTimer.state === "finished" && "bg-destructive/20",
            leftTimer.timeRemaining <= 10_000 &&
              leftTimer.state === "running" &&
              "bg-warning/10",
            leftTimer.state === "running" && "bg-primary/5",
          )}
        >
          {leftName && (
            <div className="absolute top-4 left-4 flex items-center gap-2">
              {leftUser?.avatarId && (
                <Avatar
                  className="size-8"
                  cloudflareId={leftUser.avatarId}
                  alt={leftName}
                >
                  <AvatarImage width={64} quality={90} />
                  <AvatarFallback name={leftName} />
                </Avatar>
              )}
              <span className="text-lg font-semibold">{leftName}</span>
            </div>
          )}
          <CountdownDisplay
            timeRemaining={leftTimer.timeRemaining}
            maxSeconds={initialSeconds}
            isRunning={leftTimer.state === "running"}
            isFinished={leftTimer.state === "finished"}
            className="text-[12vw]"
          />
          <div className="text-muted-foreground absolute bottom-4 text-sm">
            {leftTimer.state === "idle" && "waiting"}
            {leftTimer.state === "running" && "running"}
            {leftTimer.state === "paused" && "paused"}
            {leftTimer.state === "finished" && "finished"}
          </div>
        </div>

        {/* Horizontal divider (mobile) */}
        <div className="bg-border h-px md:hidden" />

        {/* Right Timer */}
        <div
          className={cn(
            "relative flex flex-1 flex-col items-center justify-center transition-colors duration-200",
            rightTimer.state === "finished" && "bg-destructive/20",
            rightTimer.timeRemaining <= 10_000 &&
              rightTimer.state === "running" &&
              "bg-warning/10",
            rightTimer.state === "running" && "bg-primary/5",
          )}
        >
          {rightName && (
            <div className="absolute top-4 right-4 flex items-center gap-2 md:left-auto">
              <span className="text-lg font-semibold md:hidden">
                {rightName}
              </span>
              {rightUser?.avatarId && (
                <Avatar
                  className="size-8"
                  cloudflareId={rightUser.avatarId}
                  alt={rightName}
                >
                  <AvatarImage width={64} quality={90} />
                  <AvatarFallback name={rightName} />
                </Avatar>
              )}
              <span className="hidden text-lg font-semibold md:block">
                {rightName}
              </span>
            </div>
          )}
          <CountdownDisplay
            timeRemaining={rightTimer.timeRemaining}
            maxSeconds={initialSeconds}
            isRunning={rightTimer.state === "running"}
            isFinished={rightTimer.state === "finished"}
            className="text-[12vw]"
          />
          <div className="text-muted-foreground absolute bottom-4 text-sm">
            {rightTimer.state}
          </div>
        </div>
      </div>

      {/* Hotkey hints */}
      <div className="flex items-center justify-end border-t px-4 py-3">
        <p className="text-muted-foreground text-xs">
          <kbd className="bg-muted text-2xs rounded px-1 font-mono">space</kbd>{" "}
          start/switch{" "}
          <kbd className="bg-muted text-2xs rounded px-1 font-mono">r</kbd>{" "}
          reset
          {onClose && (
            <>
              {" "}
              <kbd className="bg-muted text-2xs rounded px-1 font-mono">
                b
              </kbd>{" "}
              bracket
            </>
          )}
        </p>
      </div>
    </div>
  )
}
