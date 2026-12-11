import { lazy, Suspense } from "react"

import {
  MentionTextareaFrame,
  MentionTextareaPlaceholder,
} from "~/components/input/mention-textarea-frame"

import type { MentionTextareaProps } from "~/components/input/mention-editor"

// tiptap is about 400 KB of JS. Loading it on render, not on import, keeps
// it out of route chunks, so a viewport preload of a page with a message
// box does not fetch it.
const MentionEditor = lazy(() =>
  import("~/components/input/mention-editor").then((m) => ({
    default: m.MentionEditor,
  })),
)

/**
 * Textarea with @mention support via tiptap.
 *
 * Accepts and emits storage format (@[userId]).
 * Supports bold/italic formatting with keyboard shortcuts and markdown input rules.
 */
export function MentionTextarea(props: MentionTextareaProps) {
  return (
    <Suspense
      fallback={
        <MentionTextareaFrame
          rows={props.rows ?? 3}
          className={props.className}
        >
          <MentionTextareaPlaceholder
            placeholder={props.placeholder ?? ""}
            id={props.id}
            ariaLabelledBy={props["aria-labelledby"]}
          />
        </MentionTextareaFrame>
      }
    >
      <MentionEditor {...props} />
    </Suspense>
  )
}
