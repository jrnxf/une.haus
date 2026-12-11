import { z } from "zod"

import { labListSchema } from "~/lib/labs/schemas"

const flashTypeEnum = z.enum(["info", "error", "warning", "success"])

const flashSchema = z.object({
  type: flashTypeEnum,
  message: z.string(),
})

export const hausSessionSchema = z.object({
  flash: flashSchema.optional(),
  // Email proven via auth code but with no account yet — consumed by register.
  pendingEmail: z.string().email().optional(),
  theme: z.enum(["light", "dark", "system"]).default("system"),
  sidebarOpen: z.boolean().default(true),
  // The labs this visitor turned on at /settings. A signed-in member also has
  // them in user_labs, and sign-in merges the two.
  labs: labListSchema,
  user: z
    .object({
      avatarId: z.string().nullable(),
      email: z.string().email(),
      id: z.number(),
      name: z.string(),
    })
    .optional(),
})

export type HausSession = z.infer<typeof hausSessionSchema>

export const setFlashSchema = flashSchema

export const setThemeSchema = z.enum(["light", "dark", "system"])

export const setSidebarSchema = z.boolean()
