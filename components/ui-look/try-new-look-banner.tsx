"use client";

/**
 * "Try the new look" (UI revamp S3, US-C1): a banner above the page in the
 * classic look, never a pop-up. The server decides when it shows (once per
 * person, not while snoozed, not after they chose). "Try it" switches at once
 * and keeps the page; "Not now" hides it for 14 days.
 */

import { useState } from "react";
import { Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useUiLook } from "@/lib/ui-look/ui-look-provider";

export const BANNER_SNOOZE_DAYS = 14;

const WHAT_IS_NEW = {
  admin: "A shorter menu, settings in one place, and “Go to a page” (Ctrl K).",
  member: "Give in the middle of the bottom bar, your giving history one tap away, and everything else under “Me”.",
};

export function TryNewLookBanner({ area = "admin" }: { area?: keyof typeof WHAT_IS_NEW }) {
  const { look, showBanner, canChoose, chooseLook, snoozeBanner } = useUiLook();
  const [busy, setBusy] = useState(false);
  if (look !== "classic" || !showBanner || !canChoose) return null;

  return (
    <section
      aria-label="Try the new look"
      className="mb-6 flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center"
    >
      <Sparkles aria-hidden className="h-5 w-5 shrink-0 text-primary" />
      <div className="flex-1 text-sm">
        <p className="font-semibold">Try the new look</p>
        <p className="text-muted-foreground">
          {WHAT_IS_NEW[area]} Your pages and permissions stay the same, and you can switch back at any time.
        </p>
      </div>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await snoozeBanner(BANNER_SNOOZE_DAYS);
            } finally {
              setBusy(false);
            }
          }}
        >
          Not now
        </Button>
        <Button size="sm" disabled={busy} onClick={() => chooseLook("new")}>
          Try it
        </Button>
      </div>
    </section>
  );
}

/** The classic header's way to switch (classic has no account menu). Hidden when choosing is off. */
export function ClassicLookSwitch({ compact = false }: { compact?: boolean }) {
  const { look, canChoose, chooseLook } = useUiLook();
  if (look !== "classic" || !canChoose) return null;
  if (compact) {
    return (
      <Button variant="ghost" size="icon-mobile" onClick={() => chooseLook("new")} aria-label="Use the new look">
        <Sparkles className="h-5 w-5" />
      </Button>
    );
  }
  return (
    <>
      <Button variant="ghost" size="icon-mobile" className="sm:hidden" onClick={() => chooseLook("new")} aria-label="Use the new look">
        <Sparkles className="h-5 w-5" />
      </Button>
      <Button variant="outline" size="sm" className="hidden sm:flex" onClick={() => chooseLook("new")} aria-label="Use the new look">
        <Sparkles className="mr-2 h-4 w-4" />
        New look
      </Button>
    </>
  );
}
