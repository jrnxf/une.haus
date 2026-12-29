// D1 Sessions API bookmark round-trip: the cookie carries the database
// version this browser last saw, so the next request's session never reads
// a replica older than that (read-your-writes across requests).
export const D1_BOOKMARK_COOKIE = "d1-bookmark"

const BOOKMARK = /^[\da-f]{8}-[\da-f]{8}-[\da-f]{8}-[\da-f]{32}$/

// The browser controls this cookie, and D1 fails every query of a session
// that starts from a malformed bookmark. Drop anything D1 did not issue.
export function readBookmark(request: Request): string | undefined {
  const cookie = request.headers.get("cookie") ?? ""
  const value = cookie.match(/(?:^|;\s*)d1-bookmark=([^;]+)/)?.[1]
  return value && BOOKMARK.test(value) ? value : undefined
}
