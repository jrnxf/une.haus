import { notFound } from "@tanstack/react-router"
import { z } from "zod"

import { getUserSchema } from "~/lib/users/schemas"

// Builds a route's `params.parse`. A URL that does not fit the schema, such as
// /posts/abc, names a page that does not exist, so it must answer 404. A bare
// schema.parse throws a ZodError, which the router serves as a 500.
//
// Call it at module level: the router cannot infer the param types from a
// generic call inside the route options.
export function parsePathParams<Params>(schema: z.ZodType<Params>) {
  return (params: unknown): Params => {
    const result = schema.safeParse(params)
    if (!result.success) throw notFound()
    return result.data
  }
}

// The trick routes keep the id as a string, as their links pass it.
export const parseTrickParams = parsePathParams(
  z.object({ trickId: z.string().regex(/^\d+$/) }),
)

export const parseUserParams = parsePathParams(getUserSchema)
