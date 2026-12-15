export type TimerSide = 1 | 2

export type TimerPhase = "idle" | "running" | "paused" | "finished"

export type PlayPauseTransition =
  | { type: "reset" }
  | { type: "switch"; pause: TimerSide | null; start: TimerSide | null }

/**
 * What the play/pause control does, derived only from the phase of each
 * timer. `first` is the side shown first (left/top) after any swap.
 *
 * - both finished: reset
 * - one running: pause it and start the other unless it has finished
 * - none running: start the first side that has not finished
 */
export function playPauseTransition(
  phases: Record<TimerSide, TimerPhase>,
  first: TimerSide,
): PlayPauseTransition {
  const second: TimerSide = first === 1 ? 2 : 1

  if (phases[1] === "finished" && phases[2] === "finished") {
    return { type: "reset" }
  }

  const running = [first, second].find((side) => phases[side] === "running")
  if (running !== undefined) {
    const other: TimerSide = running === 1 ? 2 : 1
    return {
      type: "switch",
      pause: running,
      start: phases[other] === "finished" ? null : other,
    }
  }

  const next = [first, second].find((side) => phases[side] !== "finished")
  return { type: "switch", pause: null, start: next ?? null }
}
