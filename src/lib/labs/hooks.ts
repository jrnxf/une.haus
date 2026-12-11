import { useMutation, useQueryClient } from "@tanstack/react-query"
import { rootRouteId, useRouteContext, useRouter } from "@tanstack/react-router"

import { labs } from "~/lib/labs"

import type { Lab } from "~/lib/labs/schemas"

// True when the visitor turned this lab on at /settings.
export function useLab(lab: Lab) {
  const { session } = useRouteContext({ from: rootRouteId })
  return session.labs.includes(lab)
}

export function useSetLab() {
  const router = useRouter()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (data: { lab: Lab; on: boolean }) => labs.set.fn({ data }),
    onSuccess: async () => {
      // The root route reads labs from the session query in beforeLoad.
      // Reset the query, then rerun beforeLoad so every page sees the change.
      await queryClient.resetQueries({ queryKey: ["session.get"] })
      await router.invalidate()
    },
  })
}
