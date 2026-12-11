import { describe, expect, it } from "bun:test"

import {
  applyFilters,
  groupItems,
  type ListConfig,
  searchFromState,
  stateFromSearch,
  toggleValue,
  valueCounts,
} from "./engine"

type Trick = { name: string; elements: string[]; inventor: string }

const TRICKS: Trick[] = [
  { name: "180-unispin", elements: ["spin"], inventor: "ana" },
  { name: "crankflip", elements: ["flip"], inventor: "ben" },
  { name: "360-crankflip", elements: ["flip", "spin"], inventor: "ana" },
  { name: "wheel-walk", elements: [], inventor: "cy" },
]

const config: ListConfig<Trick> = {
  noun: "tricks",
  views: [{ id: "all", name: "all", test: () => true, empty: "none" }],
  fields: [
    { key: "name", name: "name", kind: "text", get: (t) => t.name },
    {
      key: "elements",
      name: "elements",
      kind: "set",
      get: (t) => t.elements,
    },
    { key: "inventor", name: "inventor", kind: "enum", get: (t) => t.inventor },
  ],
  groups: [
    {
      id: "element",
      name: "element",
      keys: (t) => (t.elements.length > 0 ? t.elements : ["none"]),
      sort: (a, b, sizes) => (sizes.get(b) ?? 0) - (sizes.get(a) ?? 0),
    },
  ],
  defaultGroup: "element",
  orders: [
    { id: "az", name: "a-z", compare: (a, b) => a.name.localeCompare(b.name) },
  ],
  toggles: [
    { id: "desc", name: "description" },
    { id: "year", name: "year", off: true },
  ],
}

const names = (items: Trick[]) => items.map((t) => t.name)
const filter = (field: string, op: string, values: string[]) =>
  applyFilters(config, [{ field, op, values }], TRICKS)

describe("set operators", () => {
  it("tell includes any, all, none and exactly apart", () => {
    const both = ["flip", "spin"]
    expect(names(filter("elements", "any", both))).toEqual([
      "180-unispin",
      "crankflip",
      "360-crankflip",
    ])
    expect(names(filter("elements", "all", both))).toEqual(["360-crankflip"])
    expect(names(filter("elements", "none", both))).toEqual(["wheel-walk"])
    expect(names(filter("elements", "exact", ["flip"]))).toEqual(["crankflip"])
  })
})

describe("enum and text operators", () => {
  it("is not excludes every picked value", () => {
    expect(names(filter("inventor", "not", ["ana", "ben"]))).toEqual([
      "wheel-walk",
    ])
  })

  it("text ignores case, spaces and dashes", () => {
    expect(names(filter("name", "contains", ["360 Crank"]))).toEqual([
      "360-crankflip",
    ])
    expect(names(filter("name", "starts", ["crank"]))).toEqual(["crankflip"])
  })
})

describe("groupItems", () => {
  it("puts an item in each of its groups and sorts groups by size", () => {
    const groups = groupItems(config, "element", TRICKS) ?? []
    expect(groups.map((g) => [g.key, g.items.length])).toEqual([
      ["spin", 2],
      ["flip", 2],
      ["none", 1],
    ])
  })
})

describe("toggleValue", () => {
  it("removes the filter when its last value goes", () => {
    const one = toggleValue(config, [], "inventor", "ana")
    expect(one).toEqual([{ field: "inventor", op: "is", values: ["ana"] }])
    expect(toggleValue(config, one, "inventor", "ana")).toEqual([])
  })
})

describe("valueCounts", () => {
  it("counts each value once per item", () => {
    const field = config.fields[1]
    if (!field) throw new Error("no field")
    expect(valueCounts(field, TRICKS)).toEqual([
      { value: "flip", label: "flip", count: 2 },
      { value: "spin", label: "spin", count: 2 },
    ])
  })
})

describe("URL state", () => {
  it("keeps only what differs from the defaults, and reads it back", () => {
    const defaults = stateFromSearch(config, {})
    expect(searchFromState(config, defaults)).toEqual({
      view: undefined,
      filters: undefined,
      group: undefined,
      order: undefined,
      layout: undefined,
      hide: undefined,
      show: undefined,
    })

    const changed = {
      ...defaults,
      filters: [{ field: "elements", op: "all", values: ["flip"] }],
      group: "none",
      hidden: new Set(["desc"]),
    }
    const search = searchFromState(config, changed)
    expect(search.hide).toEqual(["desc"])
    expect(search.show).toEqual(["year"])
    expect(stateFromSearch(config, search)).toEqual(changed)
  })

  it("drops a filter on an unknown field or operator", () => {
    const state = stateFromSearch(config, {
      filters: [
        { field: "nope", op: "any", values: ["x"] },
        { field: "elements", op: "bogus", values: ["x"] },
      ],
    })
    expect(state.filters).toEqual([])
  })
})
