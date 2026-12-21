/** Sign-in helpers (UI revamp S7, US-E10). */

/** Seconds before "Send a new code" can be pressed again (S7, US-E10). */
export const RESEND_SECONDS = 60;

/** "254712345678" → "+254 712 345 678", so people recognise their number. */
export function formatKenyanPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (/^254\d{9}$/.test(digits)) {
    return `+254 ${digits.slice(3, 6)} ${digits.slice(6, 9)} ${digits.slice(9)}`;
  }
  return phone;
}
