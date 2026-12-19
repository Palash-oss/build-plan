/**
 * The sample build's calendar: week 1 starts 14 Sep 2026 (mockup START), today is week 14.
 * Dates never depend on the real clock, so screens and tests stay stable.
 */
const START = Date.UTC(2026, 8, 14);
/** Month names as Chrome's en-IN formatting writes them (the mockup's output), fixed here so the
 * server and the browser always agree whatever ICU version they ship. */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];

export const WEEK = 14;
export const TOTAL_WEEKS = 38;

/** "14 Sept": a date as the mockup shows it. */
export function dayMonth(t: number) {
  const d = new Date(t);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** Start date of build week `w`. */
export const weekStart = (w: number) => START + (w - 1) * 7 * 86_400_000;

/** "4 Jan": the mockup's wk(w). */
export const wk = (w: number) => dayMonth(weekStart(w));

/** "Today" in the sample: Wednesday of week 14 (the latest site update is stamped 16 Dec). */
export const TODAY = dayMonth(weekStart(WEEK) + 2 * 86_400_000);
export const YEAR = 2026;

/** "30 Jun 2027". */
export const fullDate = (t: number) => `${dayMonth(t)} ${new Date(t).getUTCFullYear()}`;
