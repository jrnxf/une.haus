import { type CSSProperties, type ReactNode } from "react"

import { cn } from "~/lib/utils"

/** The textarea chrome around the mention editor, shared with its loading shell. */
export function MentionTextareaFrame({
  rows,
  className,
  ready,
  children,
}: {
  rows: number
  className?: string
  ready?: boolean
  children: ReactNode
}) {
  return (
    <div
      data-mention-ready={ready ? "true" : undefined}
      style={{ "--mention-rows": rows } as CSSProperties}
      className={cn(
        "tiptap-wrapper [&_.tiptap]:break-words [&_.tiptap]:outline-none [&_.tiptap_p]:m-0",
        "[&_.tiptap]:min-h-[calc(var(--mention-rows)*1.25rem)] sm:[&_.tiptap]:min-h-[calc(var(--mention-rows)*1.5rem)]",
        "[&_.tiptap_.is-editor-empty:first-child::before]:text-muted-foreground [&_.tiptap_.is-editor-empty:first-child::before]:pointer-events-none [&_.tiptap_.is-editor-empty:first-child::before]:float-left [&_.tiptap_.is-editor-empty:first-child::before]:h-0 [&_.tiptap_.is-editor-empty:first-child::before]:content-[attr(data-placeholder)]",

        // standard textarea
        "border-input ring-offset-background dark:bg-input/30 flex w-full flex-col rounded-md border bg-transparent px-3 py-2 text-sm sm:text-base",
        "placeholder:text-muted-foreground",
        "focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
    >
      {children}
    </div>
  )
}

/** What the editor area shows before tiptap mounts: the placeholder text. */
export function MentionTextareaPlaceholder({
  placeholder,
  id,
  ariaLabelledBy,
}: {
  placeholder: string
  id?: string
  ariaLabelledBy?: string
}) {
  return (
    <div
      className="tiptap outline-none"
      role="textbox"
      aria-hidden
      {...(id ? { id } : {})}
      {...(ariaLabelledBy ? { "aria-labelledby": ariaLabelledBy } : {})}
    >
      <p className="text-muted-foreground m-0 [font-variant-ligatures:none]">
        {placeholder}
      </p>
    </div>
  )
}
