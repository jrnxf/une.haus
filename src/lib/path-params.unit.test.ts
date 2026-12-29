import { describe, expect, it } from "bun:test"
import { z } from "zod"

import { parsePathParams, parseTrickParams } from "./path-params"

function thrownBy(fn: () => unknown): unknown {
  try {
    fn()
  } catch (error) {
    return error
  }
  return undefined
}

describe("parsePathParams", () => {
  const parse = parsePathParams(z.object({ postId: z.coerce.number() }))

  it("returns the parsed params", () => {
    expect(parse({ postId: "12" })).toEqual({ postId: 12 })
  })

  // Anything but notFound() reaches the visitor as a 500.
  it("throws notFound for an id that is not a number", () => {
    expect(thrownBy(() => parse({ postId: "abc" }))).toHaveProperty(
      "isNotFound",
      true,
    )
    expect(
      thrownBy(() => parseTrickParams({ trickId: "dan-heaton" })),
    ).toHaveProperty("isNotFound", true)
  })
})
