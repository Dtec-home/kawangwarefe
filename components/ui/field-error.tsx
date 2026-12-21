import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * The reason a field is wrong, shown right under it (US-E4).
 *
 * Give the field `aria-invalid` and `aria-describedby={id}` so a screen
 * reader reads the reason with the field. Renders nothing without a message.
 */
export function FieldError({ id, message, className }: { id: string; message?: string | null; className?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className={cn("text-sm text-destructive", className)} data-slot="field-error">
      {message}
    </p>
  );
}

/** Props for the field a `FieldError` belongs to. */
export function fieldErrorProps(id: string, message?: string | null) {
  return message ? { "aria-invalid": true as const, "aria-describedby": id } : {};
}
