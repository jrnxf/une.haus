import { z } from "zod"

// The labs a member can turn on at /settings. To add one, add its id here.
// To retire one, remove its id: cookies and rows that still name it are
// ignored.
const LABS = ["linear-filters"] as const

export type Lab = (typeof LABS)[number]

export function isLab(value: string): value is Lab {
  return (LABS as readonly string[]).includes(value)
}

// The labs that are on, as the session cookie holds them. A missing or bad
// value reads as none, and a retired lab drops out.
export const labListSchema = z
  .array(z.string())
  .catch([])
  .transform((ids) => [...new Set(ids.filter(isLab))])

export const setLabSchema = z.object({
  lab: z.enum(LABS),
  on: z.boolean(),
})
