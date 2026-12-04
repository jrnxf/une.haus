import { describe, expect, it } from "bun:test"

import {
  buildIndexes,
  buildTricksData,
  computeAllNeighbors,
  computeDepthsAndDependents,
  describeModifierDiff,
  modifierDirection,
} from "./compute"
import { type Trick, type TrickModifiers } from "./types"

// ── helpers ──────────────────────────────────────────────────────────

function baseMods(overrides: Partial<TrickModifiers> = {}): TrickModifiers {
  return {
    flips: 0,
    spin: 0,
    wrap: "none",
    twist: 0,
    fakie: false,
    tire: "none",
    switchStance: false,
    late: false,
    ...overrides,
  }
}

function makeTrick(overrides: Partial<Trick> & { id: number }): Trick {
  return {
    name: `trick ${overrides.id}`,
    alternateNames: [],
    elements: [],
    description: "",
    videos: [],
    prerequisite: null,
    optionalPrerequisite: null,
    notes: null,
    referenceVideoUrl: null,
    referenceVideoTimestamp: null,
    modifiers: baseMods(),
    neighbors: [],
    depth: 0,
    dependents: [],
    ...overrides,
  }
}

// ── computeDepthsAndDependents ────────────────────────────────────

describe("computeDepthsAndDependents", () => {
  it("sets root tricks to depth 0", () => {
    const tricks = [makeTrick({ id: 1 }), makeTrick({ id: 2 })]
    computeDepthsAndDependents(tricks)
    expect(tricks[0]?.depth).toBe(0)
    expect(tricks[1]?.depth).toBe(0)
  })

  it("computes depth via prerequisite chain", () => {
    const tricks = [
      makeTrick({ id: 1 }),
      makeTrick({ id: 2, prerequisite: 1 }),
      makeTrick({ id: 3, prerequisite: 2 }),
    ]
    computeDepthsAndDependents(tricks)
    expect(tricks[0]?.depth).toBe(0)
    expect(tricks[1]?.depth).toBe(1)
    expect(tricks[2]?.depth).toBe(2)
  })

  it("builds dependents lists from prerequisites", () => {
    const tricks = [
      makeTrick({ id: 1 }),
      makeTrick({ id: 2, prerequisite: 1 }),
      makeTrick({ id: 3, prerequisite: 1 }),
    ]
    computeDepthsAndDependents(tricks)
    expect(tricks[0]?.dependents).toContain(2)
    expect(tricks[0]?.dependents).toContain(3)
  })

  it("builds dependents from optional prerequisites", () => {
    const tricks = [
      makeTrick({ id: 1 }),
      makeTrick({ id: 2, optionalPrerequisite: 1 }),
    ]
    computeDepthsAndDependents(tricks)
    expect(tricks[0]?.dependents).toContain(2)
  })

  it("handles disconnected tricks by setting depth 0", () => {
    const tricks = [
      makeTrick({ id: 1 }),
      makeTrick({ id: 2, prerequisite: 999 }),
    ]
    computeDepthsAndDependents(tricks)
    expect(tricks[1]?.depth).toBe(0)
  })

  it("handles branching prerequisites", () => {
    const tricks = [
      makeTrick({ id: 1 }),
      makeTrick({ id: 2, prerequisite: 1 }),
      makeTrick({ id: 3, prerequisite: 1 }),
      makeTrick({ id: 4, prerequisite: 2 }),
    ]
    computeDepthsAndDependents(tricks)
    expect(tricks[0]?.depth).toBe(0)
    expect(tricks[1]?.depth).toBe(1)
    expect(tricks[2]?.depth).toBe(1)
    expect(tricks[3]?.depth).toBe(2)
  })

  it("resets depth and dependents before computing", () => {
    const tricks = [
      makeTrick({ id: 1, depth: 99, dependents: [999] }),
      makeTrick({ id: 2, prerequisite: 1, depth: 99 }),
    ]
    computeDepthsAndDependents(tricks)
    expect(tricks[0]?.depth).toBe(0)
    expect(tricks[1]?.depth).toBe(1)
    expect(tricks[0]?.dependents).toEqual([2])
  })

  it("handles empty array", () => {
    const tricks: Trick[] = []
    computeDepthsAndDependents(tricks)
    expect(tricks).toEqual([])
  })
})

// ── describeModifierDiff ──────────────────────────────────────────

describe("describeModifierDiff", () => {
  it("returns 'nearby' when modifiers are identical", () => {
    const m = baseMods()
    expect(describeModifierDiff(m, m)).toBe("nearby")
  })

  it("describes increased flips", () => {
    expect(describeModifierDiff(baseMods(), baseMods({ flips: 1 }))).toBe(
      "more flips",
    )
  })

  it("describes decreased flips", () => {
    expect(
      describeModifierDiff(baseMods({ flips: 2 }), baseMods({ flips: 1 })),
    ).toBe("less flips")
  })

  it("describes added wrap", () => {
    expect(describeModifierDiff(baseMods(), baseMods({ wrap: "side" }))).toBe(
      "add side",
    )
  })

  it("describes removed wrap", () => {
    expect(describeModifierDiff(baseMods({ wrap: "side" }), baseMods())).toBe(
      "remove side",
    )
  })

  it("describes changed wrap (lateral)", () => {
    expect(
      describeModifierDiff(
        baseMods({ wrap: "side" }),
        baseMods({ wrap: "backside" }),
      ),
    ).toBe("add backside")
  })

  it("describes added tire", () => {
    expect(
      describeModifierDiff(baseMods(), baseMods({ tire: "to tire" })),
    ).toBe("add tire")
  })

  it("describes removed tire", () => {
    expect(
      describeModifierDiff(baseMods({ tire: "to tire" }), baseMods()),
    ).toBe("remove tire")
  })

  it("describes boolean toggle additions", () => {
    expect(describeModifierDiff(baseMods(), baseMods({ fakie: true }))).toBe(
      "add fakie",
    )
    expect(
      describeModifierDiff(baseMods(), baseMods({ switchStance: true })),
    ).toBe("add switch")
    expect(describeModifierDiff(baseMods(), baseMods({ late: true }))).toBe(
      "add late",
    )
  })

  it("describes boolean toggle removals", () => {
    expect(describeModifierDiff(baseMods({ fakie: true }), baseMods())).toBe(
      "remove fakie",
    )
  })

  it("describes multiple changes", () => {
    const result = describeModifierDiff(
      baseMods(),
      baseMods({ flips: 1, fakie: true }),
    )
    expect(result).toContain("more flips")
    expect(result).toContain("add fakie")
  })

  it("describes spin changes", () => {
    expect(describeModifierDiff(baseMods(), baseMods({ spin: 180 }))).toBe(
      "more spins",
    )
    expect(
      describeModifierDiff(baseMods({ spin: 360 }), baseMods({ spin: 180 })),
    ).toBe("less spins")
  })

  it("describes twist changes", () => {
    expect(describeModifierDiff(baseMods(), baseMods({ twist: 180 }))).toBe(
      "more twists",
    )
  })
})

// ── modifierDirection ─────────────────────────────────────────────

describe("modifierDirection", () => {
  it("returns 'adds' when complexity increases", () => {
    expect(modifierDirection(baseMods(), baseMods({ flips: 1 }))).toBe("adds")
  })

  it("returns 'removes' when complexity decreases", () => {
    expect(modifierDirection(baseMods({ flips: 2 }), baseMods())).toBe(
      "removes",
    )
  })

  it("returns 'adds' when balanced (tie goes to adds)", () => {
    expect(
      modifierDirection(baseMods({ flips: 1 }), baseMods({ fakie: true })),
    ).toBe("adds")
  })

  it("returns 'adds' for identical modifiers", () => {
    expect(modifierDirection(baseMods(), baseMods())).toBe("adds")
  })

  it("counts wrap none→something as adds", () => {
    expect(modifierDirection(baseMods(), baseMods({ wrap: "side" }))).toBe(
      "adds",
    )
  })

  it("counts wrap something→none as removes", () => {
    expect(modifierDirection(baseMods({ wrap: "side" }), baseMods())).toBe(
      "removes",
    )
  })

  it("counts lateral wrap change as adds", () => {
    expect(
      modifierDirection(
        baseMods({ wrap: "side" }),
        baseMods({ wrap: "backside" }),
      ),
    ).toBe("adds")
  })

  it("counts tire none→something as adds", () => {
    expect(modifierDirection(baseMods(), baseMods({ tire: "to tire" }))).toBe(
      "adds",
    )
  })

  it("counts tire something→none as removes", () => {
    expect(modifierDirection(baseMods({ tire: "from tire" }), baseMods())).toBe(
      "removes",
    )
  })

  it("counts boolean toggle true as adds", () => {
    expect(modifierDirection(baseMods(), baseMods({ fakie: true }))).toBe(
      "adds",
    )
    expect(
      modifierDirection(baseMods(), baseMods({ switchStance: true })),
    ).toBe("adds")
    expect(modifierDirection(baseMods(), baseMods({ late: true }))).toBe("adds")
  })

  it("counts boolean toggle false as removes", () => {
    expect(modifierDirection(baseMods({ late: true }), baseMods())).toBe(
      "removes",
    )
  })

  it("handles multiple changes with net adds", () => {
    expect(
      modifierDirection(
        baseMods(),
        baseMods({ flips: 1, spin: 180, fakie: true }),
      ),
    ).toBe("adds")
  })

  it("handles multiple changes with net removes", () => {
    expect(
      modifierDirection(
        baseMods({ flips: 2, spin: 360, fakie: true }),
        baseMods(),
      ),
    ).toBe("removes")
  })
})

// ── computeAllNeighbors ───────────────────────────────────────────

describe("computeAllNeighbors", () => {
  it("connects simple tricks that differ by one flip", () => {
    const tricks = [
      makeTrick({ id: 1, modifiers: baseMods({ flips: 0 }) }),
      makeTrick({ id: 2, modifiers: baseMods({ flips: 1 }) }),
    ]
    computeAllNeighbors(tricks)
    expect(tricks[0]?.neighbors.some((n) => n.id === 2)).toBe(true)
    expect(tricks[1]?.neighbors.some((n) => n.id === 1)).toBe(true)
  })

  it("does not connect tricks differing by two dimensions", () => {
    const tricks = [
      makeTrick({ id: 1, modifiers: baseMods() }),
      makeTrick({
        id: 2,
        modifiers: baseMods({ flips: 1, spin: 180 }),
      }),
    ]
    computeAllNeighbors(tricks)
    expect(tricks[0]?.neighbors.some((n) => n.id === 2)).toBe(false)
  })

  it("connects simple tricks that differ by spin", () => {
    const tricks = [
      makeTrick({ id: 1, modifiers: baseMods({ spin: 0 }) }),
      makeTrick({ id: 2, modifiers: baseMods({ spin: 90 }) }),
    ]
    computeAllNeighbors(tricks)
    expect(tricks[0]?.neighbors.some((n) => n.id === 2)).toBe(true)
  })

  it("connects simple tricks that differ by fakie toggle", () => {
    const tricks = [
      makeTrick({ id: 1, modifiers: baseMods() }),
      makeTrick({ id: 2, modifiers: baseMods({ fakie: true }) }),
    ]
    computeAllNeighbors(tricks)
    expect(tricks[0]?.neighbors.some((n) => n.id === 2)).toBe(true)
  })

  it("handles empty tricks array", () => {
    const tricks: Trick[] = []
    computeAllNeighbors(tricks)
    expect(tricks).toEqual([])
  })
})

// ── buildIndexes ──────────────────────────────────────────────────

describe("buildIndexes", () => {
  it("builds byId lookup", () => {
    const tricks = [
      makeTrick({ id: 1, depth: 0 }),
      makeTrick({ id: 2, depth: 0 }),
    ]
    const result = buildIndexes(tricks)
    expect(result.byId[1]).toBe(tricks[0])
    expect(result.byId[2]).toBe(tricks[1])
  })

  it("groups tricks by element", () => {
    const tricks = [
      makeTrick({ id: 1, elements: ["spin"], depth: 0 }),
      makeTrick({ id: 2, elements: ["spin", "flip"], depth: 0 }),
      makeTrick({ id: 3, elements: ["flip"], depth: 0 }),
    ]
    const result = buildIndexes(tricks)
    expect(result.byElement.spin).toHaveLength(2)
    expect(result.byElement.flip).toHaveLength(2)
  })

  it("sorts elements by predefined order", () => {
    const tricks = [
      makeTrick({ id: 1, elements: ["flip"], depth: 0 }),
      makeTrick({ id: 2, elements: ["spin"], depth: 0 }),
      makeTrick({ id: 3, elements: ["wrap"], depth: 0 }),
    ]
    const result = buildIndexes(tricks)
    expect(result.elements).toEqual(["spin", "flip", "wrap"])
  })

  it("puts unknown elements after predefined ones", () => {
    const tricks = [
      makeTrick({ id: 1, elements: ["spin"], depth: 0 }),
      makeTrick({ id: 2, elements: ["zebra"], depth: 0 }),
    ]
    const result = buildIndexes(tricks)
    expect(result.elements.indexOf("spin")).toBeLessThan(
      result.elements.indexOf("zebra"),
    )
  })

  it("sorts tricks within each element by depth then name", () => {
    const tricks = [
      makeTrick({ id: 3, name: "crankflip", elements: ["flip"], depth: 1 }),
      makeTrick({
        id: 1,
        name: "doubleflip",
        elements: ["flip"],
        depth: 0,
      }),
      makeTrick({ id: 2, name: "backflip", elements: ["flip"], depth: 0 }),
    ]
    const result = buildIndexes(tricks)
    const flipIds = result.byElement.flip?.map((t) => t.id)
    // depth 0 comes first (b, a sorted alphabetically), then depth 1 (c)
    expect(flipIds).toEqual([2, 1, 3])
  })

  it("handles empty tricks array", () => {
    const result = buildIndexes([])
    expect(result.byId).toEqual({})
    expect(result.byElement).toEqual({})
    expect(result.elements).toEqual([])
  })
})

// ── buildTricksData ───────────────────────────────────────────────

describe("buildTricksData", () => {
  it("returns complete TricksData with depths, neighbors, and indexes", () => {
    const tricks = [
      makeTrick({
        id: 1,
        elements: ["spin"],
        modifiers: baseMods({ spin: 0 }),
      }),
      makeTrick({
        id: 2,
        elements: ["spin"],
        prerequisite: 1,
        modifiers: baseMods({ spin: 90 }),
      }),
    ]
    const result = buildTricksData(tricks)

    // Depths computed
    expect(result.byId[1]?.depth).toBe(0)
    expect(result.byId[2]?.depth).toBe(1)

    // Neighbors computed
    expect(result.byId[1]?.neighbors.length).toBeGreaterThan(0)

    // Indexes built
    expect(result.elements).toContain("spin")
    expect(result.byElement.spin).toHaveLength(2)
  })
})
