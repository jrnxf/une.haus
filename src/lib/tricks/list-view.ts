// The linear-style list view of /tricks (a labs feature, see /settings).

import { type ListConfig } from "~/lib/list-view/engine"
import { type Trick } from "~/lib/tricks/types"

// The order of the trick list today: names that start with a letter first,
// then names that start with a number, by that number.
function compareTrickNames(a: string, b: string) {
  const aNum = /^\d/.test(a)
  const bNum = /^\d/.test(b)
  if (aNum !== bNum) return aNum ? 1 : -1
  if (aNum && bNum) {
    const diff = Number.parseInt(a, 10) - Number.parseInt(b, 10)
    if (diff !== 0) return diff
  }
  return a.localeCompare(b)
}

const NO_ELEMENTS = "no elements"
const YEAR_UNKNOWN = "year unknown"

function elementCombo(trick: Trick) {
  return trick.elements.length > 0
    ? trick.elements.toSorted().join(" + ")
    : NO_ELEMENTS
}

const bySize =
  (last?: string) =>
  (a: string, b: string, sizes: ReadonlyMap<string, number>) => {
    if (a === last) return 1
    if (b === last) return -1
    return (sizes.get(b) ?? 0) - (sizes.get(a) ?? 0) || a.localeCompare(b)
  }

export function tricksListConfig({
  landed,
  byId,
}: {
  // The visitor's landed trick ids, or null when signed out.
  landed: ReadonlySet<number> | null
  byId: Readonly<Record<number, Trick>>
}): ListConfig<Trick> {
  const isLanded = (t: Trick) => landed?.has(t.id) ?? false
  const landedLabel = (t: Trick) => (isLanded(t) ? "landed" : "not landed")

  return {
    noun: "tricks",
    views: [
      {
        id: "all",
        name: "all tricks",
        test: () => true,
        empty: "no tricks yet",
      },
      ...(landed
        ? [
            {
              id: "landed",
              name: "landed",
              test: isLanded,
              empty: "you have not landed a trick yet",
            },
            {
              id: "todo",
              name: "not landed",
              test: (t: Trick) => !isLanded(t),
              empty: "you have landed every trick",
            },
            {
              id: "next",
              name: "next up",
              // Not landed yet, and the prerequisite is landed (or there is
              // none).
              test: (t: Trick) => {
                if (isLanded(t)) return false
                if (t.prerequisite === null) return true
                const pre = byId[t.prerequisite]
                return pre ? isLanded(pre) : true
              },
              empty: "nothing is next up",
            },
          ]
        : []),
    ],
    fields: [
      {
        key: "name",
        name: "name",
        kind: "text",
        get: (t) => [t.name, ...t.alternateNames],
      },
      {
        key: "elements",
        name: "elements",
        kind: "set",
        plural: "elements",
        get: (t) => t.elements,
      },
      ...(landed
        ? [
            {
              key: "landed",
              name: "landed",
              kind: "enum" as const,
              values: ["landed", "not landed"],
              get: landedLabel,
            },
          ]
        : []),
      {
        key: "inventor",
        name: "inventor",
        kind: "enum",
        plural: "riders",
        get: (t) => t.inventedBy || "unknown",
      },
    ],
    groups: [
      {
        id: "combo",
        name: "element combination",
        keys: (t) => [elementCombo(t)],
        sort: bySize(NO_ELEMENTS),
      },
      {
        id: "element",
        name: "each element",
        keys: (t) => (t.elements.length > 0 ? t.elements : [NO_ELEMENTS]),
        sort: bySize(NO_ELEMENTS),
      },
      ...(landed
        ? [
            {
              id: "landed",
              name: "landed",
              keys: (t: Trick) => [landedLabel(t)],
              sort: (a: string) => (a === "landed" ? 1 : -1),
            },
          ]
        : []),
      {
        id: "decade",
        name: "decade landed",
        keys: (t) => [
          t.yearLanded
            ? `${Math.floor(t.yearLanded / 10) * 10}s`
            : YEAR_UNKNOWN,
        ],
        sort: (a, b) =>
          a === YEAR_UNKNOWN ? 1 : b === YEAR_UNKNOWN ? -1 : b.localeCompare(a),
      },
    ],
    defaultGroup: "combo",
    orders: [
      {
        id: "az",
        name: "name a–z",
        compare: (a, b) => compareTrickNames(a.name, b.name),
      },
      {
        id: "za",
        name: "name z–a",
        compare: (a, b) => compareTrickNames(b.name, a.name),
      },
      {
        id: "year",
        name: "newest first landed",
        compare: (a, b) =>
          (b.yearLanded ?? 0) - (a.yearLanded ?? 0) ||
          compareTrickNames(a.name, b.name),
      },
      {
        id: "elements",
        name: "most elements",
        compare: (a, b) =>
          b.elements.length - a.elements.length ||
          compareTrickNames(a.name, b.name),
      },
    ],
    toggles: [
      { id: "description", name: "description" },
      { id: "elements", name: "elements" },
      { id: "inventor", name: "inventor and year" },
      ...(landed
        ? [
            { id: "mark", name: "landed mark" },
            { id: "progress", name: "landed progress in groups" },
          ]
        : []),
    ],
    groupExtra: (items, { group, shows }) => {
      if (!landed || !shows("progress") || group === "landed") return null
      const count = items.filter(isLanded).length
      return `${count} / ${items.length} landed`
    },
  }
}
