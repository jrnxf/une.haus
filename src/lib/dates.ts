const monthDay = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
})

const monthDayYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
})

/** "sep 20" for a date in the current year, "sep 20, 2025" otherwise */
export function formatShortDate(date: Date, now: Date = new Date()): string {
  const format =
    date.getFullYear() === now.getFullYear() ? monthDay : monthDayYear
  return format.format(date).toLowerCase()
}

const monthYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
})

/** "jan 2021", in UTC so the server and the browser agree */
export function formatMonthYear(date: Date): string {
  return monthYear.format(date).toLowerCase()
}
