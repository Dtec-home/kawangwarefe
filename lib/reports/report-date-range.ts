/**
 * Report date ranges are Nairobi CALENDAR DAYS (INVESTIGATIONS/2026-11-29).
 *
 * `<input type="date">` gives "YYYY-MM-DD". Do not turn it into an instant:
 * `new Date("2026-10-31").toISOString()` is "2026-10-31T00:00:00.000Z" (03:00 in
 * Nairobi), and the API once cut the range there, dropping all of the last day
 * so a 25-31 Oct report disagreed with the Cash Statement by KES 155,313.
 *
 * The API reads each bound as a calendar day and includes the whole of the end
 * day, exactly like the Cash Statement, so send the picked day as is.
 */
const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function reportDayArg(value: string | null | undefined): string | null {
  const day = (value ?? "").trim();
  return CALENDAR_DAY.test(day) ? day : null;
}
