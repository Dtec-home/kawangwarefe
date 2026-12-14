"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

import { formatPhoneLocal, maskPhone } from "@/lib/phone/mask";

/**
 * A phone number shown masked ("0712 ••• 678") with a button to reveal it.
 * Use in staff lists where the full number is only sometimes needed.
 */
export function MaskedPhone({ phone, className }: { phone: string | null | undefined; className?: string }) {
  const [shown, setShown] = useState(false);
  if (!phone) return <span className={className}>—</span>;
  const Icon = shown ? EyeOff : Eye;
  return (
    <span className={`inline-flex items-center gap-1.5 ${className ?? ""}`}>
      <span className="font-mono">{shown ? formatPhoneLocal(phone) : maskPhone(phone)}</span>
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        aria-label={shown ? "Hide phone number" : "Show phone number"}
        aria-pressed={shown}
        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Icon className="h-4 w-4" aria-hidden />
      </button>
    </span>
  );
}
