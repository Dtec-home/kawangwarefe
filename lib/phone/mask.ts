/**
 * Mask a phone number for staff lists: "254712345678" → "0712 ••• 678".
 *
 * Keeps enough to tell numbers apart and to match an M-Pesa SMS, without
 * showing a full dialable number to everyone looking at the screen.
 * Anything that isn't a Kenyan number is masked the same way (first 4, last 3).
 */
export function maskPhone(raw: string | null | undefined): string {
  if (!raw) return "—";
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "—";
  const local = /^254\d{9}$/.test(digits) ? `0${digits.slice(3)}` : digits;
  if (local.length <= 7) return "•".repeat(local.length);
  return `${local.slice(0, 4)} ••• ${local.slice(-3)}`;
}

/** Full local form for when staff choose to reveal it: "0712 345 678". */
export function formatPhoneLocal(raw: string | null | undefined): string {
  if (!raw) return "—";
  const digits = raw.replace(/\D/g, "");
  const local = /^254\d{9}$/.test(digits) ? `0${digits.slice(3)}` : digits;
  return /^0\d{9}$/.test(local) ? `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}` : local;
}
