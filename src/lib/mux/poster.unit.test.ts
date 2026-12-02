import { describe, expect, test } from "bun:test"

import { getMuxPosterSrcSet } from "~/lib/mux/poster"

describe("getMuxPosterSrcSet", () => {
  test("lists one poster url per width with its w descriptor", () => {
    expect(getMuxPosterSrcSet({ playbackId: "abc", widths: [480, 960] })).toBe(
      "https://une.haus/cdn-cgi/image/format=auto,quality=60/https://image.mux.com/abc/thumbnail.jpg?time=0&width=480 480w, " +
        "https://une.haus/cdn-cgi/image/format=auto,quality=60/https://image.mux.com/abc/thumbnail.jpg?time=0&width=960 960w",
    )
  })

  test("returns undefined without a playback id", () => {
    expect(
      getMuxPosterSrcSet({ playbackId: null, widths: [480] }),
    ).toBeUndefined()
  })
})
