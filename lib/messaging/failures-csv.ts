/**
 * CSV export of a messaging campaign's failed recipients. Pure.
 * Lives outside the page file: a Next.js page may only export page fields
 * (MP-11 F.18).
 */

export interface FailedRecipientRow {
  phoneNumber: string;
  status: string;
  error: string;
  renderedBody: string;
}

export function buildFailuresCsv(recipients: FailedRecipientRow[]): string {
  const header = "phone_number,error,rendered_body";
  const rows = recipients
    .filter((r) => r.status === "failed")
    .map((r) => {
      const esc = (s: string) => `"${(s || "").replace(/"/g, '""')}"`;
      return [esc(r.phoneNumber), esc(r.error), esc(r.renderedBody)].join(",");
    });
  return [header, ...rows].join("\n");
}
