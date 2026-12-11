// The linear-style list view of /users (a labs feature, see /settings).

import { USER_DISCIPLINES } from "~/db/enums"

import type { ListConfig } from "~/lib/list-view/engine"
import type { DirectoryUser } from "~/lib/users"

const NO_LOCATION = "none"
const NO_DISCIPLINES = "no disciplines"

function flagEmoji(countryCode: string) {
  const points = [...countryCode.toUpperCase()].map(
    (char) => 127_397 + (char.codePointAt(0) ?? 0),
  )
  return points.length === 2 ? String.fromCodePoint(...points) : ""
}

const countryOf = (u: DirectoryUser) => u.location?.countryCode ?? NO_LOCATION

export function usersListConfig({
  users,
  me,
  following,
}: {
  users: readonly DirectoryUser[]
  // The visitor's id, or null when signed out.
  me: number | null
  // The ids the visitor follows.
  following: ReadonlySet<number>
}): ListConfig<DirectoryUser> {
  const names = new Map<string, string>()
  for (const u of users) {
    if (u.location) names.set(u.location.countryCode, u.location.countryName)
  }
  const myCountry = users.find((u) => u.id === me)?.location?.countryCode
  const countryLabel = (code: string) =>
    code === NO_LOCATION
      ? "no location"
      : (names.get(code) ?? code).toLowerCase()

  return {
    noun: "riders",
    views: [
      {
        id: "all",
        name: "all riders",
        test: () => true,
        empty: "no riders yet",
      },
      ...(me === null
        ? []
        : [
            {
              id: "following",
              name: "following",
              test: (u: DirectoryUser) => following.has(u.id),
              empty: "you do not follow anyone yet",
            },
            {
              id: "near",
              name: "near me",
              test: (u: DirectoryUser) =>
                myCountry !== undefined &&
                u.id !== me &&
                u.location?.countryCode === myCountry,
              empty: myCountry
                ? "no other riders in your country yet"
                : "add a location to your profile to see riders near you",
            },
          ]),
    ],
    fields: [
      { key: "name", name: "name", kind: "text", get: (u) => u.name },
      {
        key: "disciplines",
        name: "disciplines",
        kind: "set",
        plural: "disciplines",
        values: USER_DISCIPLINES,
        get: (u) => u.disciplines ?? [],
      },
      {
        key: "country",
        name: "country",
        kind: "enum",
        plural: "countries",
        get: countryOf,
        label: countryLabel,
      },
    ],
    groups: [
      {
        id: "country",
        name: "country",
        keys: (u) => [countryOf(u)],
        label: (code) =>
          code === NO_LOCATION
            ? countryLabel(code)
            : `${flagEmoji(code)} ${countryLabel(code)}`,
        sort: (a, b, sizes) => {
          if (a === NO_LOCATION) return 1
          if (b === NO_LOCATION) return -1
          return (
            (sizes.get(b) ?? 0) - (sizes.get(a) ?? 0) ||
            countryLabel(a).localeCompare(countryLabel(b))
          )
        },
      },
      {
        id: "discipline",
        name: "discipline",
        keys: (u) =>
          u.disciplines && u.disciplines.length > 0
            ? u.disciplines
            : [NO_DISCIPLINES],
        sort: (a, b, sizes) => {
          if (a === NO_DISCIPLINES) return 1
          if (b === NO_DISCIPLINES) return -1
          return (sizes.get(b) ?? 0) - (sizes.get(a) ?? 0)
        },
      },
    ],
    defaultGroup: "country",
    orders: [
      { id: "new", name: "newest member", compare: (a, b) => b.id - a.id },
      { id: "old", name: "oldest member", compare: (a, b) => a.id - b.id },
      {
        id: "az",
        name: "name a–z",
        compare: (a, b) => a.name.localeCompare(b.name),
      },
    ],
    toggles: [
      { id: "disciplines", name: "disciplines" },
      { id: "location", name: "location" },
    ],
  }
}
