/** All day boundaries follow the parent's clock in India, wherever the child or server is. */
const IST = "Asia/Kolkata";
const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit" });

export const istDate = (at: Date): string => dayFormat.format(at);

export function addDays(date: string, days: number): string {
  const at = new Date(`${date}T00:00:00Z`);
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}

/** A wall-clock time in India as a UTC instant. */
export const istInstant = (date: string, time: string): Date => new Date(`${date}T${time}:00+05:30`);

/** The last `days` dates, oldest first, ending on `end`. */
export const dateRange = (end: string, days: number): string[] =>
  Array.from({ length: days }, (_, i) => addDays(end, i - days + 1));
