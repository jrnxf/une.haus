import * as Sentry from "@sentry/tanstackstart-react"
import {
  createFileRoute,
  type ErrorComponentProps,
  redirect,
} from "@tanstack/react-router"
import { useEffect } from "react"

import { session } from "~/lib/session"

export const Route = createFileRoute("/_authed")({
  beforeLoad: async ({ context, location }) => {
    const sessionData = await context.queryClient.ensureQueryData(
      session.get.queryOptions(),
    )
    if (!sessionData.user) {
      throw redirect({
        to: "/auth",
        search: {
          redirect: location.href,
        },
      })
    }

    return {
      user: sessionData.user,
    }
  },
  errorComponent: AuthedErrorComponent,
})

function AuthedErrorComponent({ error }: ErrorComponentProps) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  if (error instanceof Error && error.message === "Not authenticated") {
    return <p>You are not authenticated</p>
  }

  throw error
}
