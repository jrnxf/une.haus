import { describe, expect, it } from "bun:test"

import { readBookmark } from "./d1-bookmark"

const BOOKMARK = "00001613-00000ae0-0000514d-9db01580ef9ddd999638aa7f1ccb4b08"

function requestWith(cookie: string) {
  return new Request("https://example.com/", { headers: { cookie } })
}

describe("readBookmark", () => {
  it("reads a bookmark that D1 issued, among other cookies", () => {
    expect(readBookmark(requestWith(`a=1; d1-bookmark=${BOOKMARK}; b=2`))).toBe(
      BOOKMARK,
    )
  })

  // D1 answers these with "invalid commitToken bookmark", a 500 on each page.
  it.each([`${BOOKMARK}'`, "garbage", "first-primary"])(
    "drops a value that D1 did not issue: %p",
    (value) => {
      expect(readBookmark(requestWith(`d1-bookmark=${value}`))).toBeUndefined()
    },
  )
})
