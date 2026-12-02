import queryString from "query-string"

export function getMuxPoster({
  playbackId,
  width,
  height,
  time = 0,
  format = "webp",
}: {
  playbackId: null | string | undefined
  time?: number
  height?: number
  width?: number
  // webp for in-app images; jpg for OG images since some scrapers reject webp
  format?: "jpg" | "png" | "webp"
}) {
  if (!playbackId) {
    return undefined
  }

  return queryString.stringifyUrl({
    url: `https://image.mux.com/${playbackId}/thumbnail.${format}`,
    query: {
      time,
      height,
      width,
    },
  })
}

// A poster sent through Cloudflare image transformations. Cloudflare
// re-encodes the Mux JPEG as AVIF (or WebP for browsers without AVIF) at
// quality 60. For the home hero at 960 wide that is 101 KB, not the 246 KB
// of the Mux WebP. Each result stays in the Cloudflare cache for a week.
export function getOptimizedMuxPoster({
  playbackId,
  width,
  time = 0,
}: {
  playbackId: null | string | undefined
  width: number
  time?: number
}) {
  const poster = getMuxPoster({ playbackId, width, time, format: "jpg" })
  if (!poster) {
    return undefined
  }

  return `https://une.haus/cdn-cgi/image/format=auto,quality=60/${poster}`
}

// A `srcset` of the same optimized poster at several widths, so the browser
// fetches the smallest one that fills the slot at the screen's pixel density.
export function getMuxPosterSrcSet({
  playbackId,
  widths,
  time = 0,
}: {
  playbackId: null | string | undefined
  widths: number[]
  time?: number
}) {
  if (!playbackId) {
    return undefined
  }

  return widths
    .map(
      (width) =>
        `${getOptimizedMuxPoster({ playbackId, width, time })} ${width}w`,
    )
    .join(", ")
}
