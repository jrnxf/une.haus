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

// A `srcset` of the same poster at several widths, so the browser fetches
// the smallest one that fills the slot at the screen's pixel density.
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
    .map((width) => `${getMuxPoster({ playbackId, width, time })} ${width}w`)
    .join(", ")
}
