import { describe, expect, it, mock } from "bun:test"
import { renderToStaticMarkup } from "react-dom/server"

import type { ReactNode } from "react"

mock.module("@tanstack/react-router", () => ({
  useNavigate: () => () => {},
  Link: ({
    children,
    params,
  }: {
    children: ReactNode
    params: { submissionId: number }
  }) => (
    <a href={`/games/rius/submissions/${params.submissionId}`}>{children}</a>
  ),
}))

describe("RiuSubmissionCard", () => {
  it("renders the submission route and stat badges", async () => {
    const { RiuSubmissionCard } = await import("./riu-submission-card")

    const markup = renderToStaticMarkup(
      <RiuSubmissionCard
        submission={{
          id: 42,
          likes: [{ id: 1 }, { id: 2 }, { id: 3 }],
          messages: [{ id: 1 }, { id: 2 }],
        }}
        set={{
          user: {
            id: 1,
            name: "Jane",
          },
          name: "Target Set",
          instructions: null,
        }}
      />,
    )

    expect(markup).toContain('href="/games/rius/submissions/42"')
    expect(markup).toContain("Target Set")
    expect(markup).toContain("3 likes")
    expect(markup).toContain("2 messages")
    // The set owner is not rendered in the card
    expect(markup).not.toContain("Jane")
  })

  it("titles the card with the submitter when showSubmitter is set", async () => {
    const { RiuSubmissionCard } = await import("./riu-submission-card")

    const markup = renderToStaticMarkup(
      <RiuSubmissionCard
        showSubmitter
        submission={{
          id: 42,
          user: { id: 7, name: "Colby" },
          likes: [],
          messages: [],
        }}
        set={{
          user: {
            id: 1,
            name: "Jane",
          },
          name: "Target Set",
          instructions: null,
        }}
      />,
    )

    expect(markup).toContain("Colby")
    expect(markup).not.toContain("Target Set")
  })
})
