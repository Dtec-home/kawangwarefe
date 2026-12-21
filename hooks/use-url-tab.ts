"use client";

/**
 * A page's tabs that keep their place in the URL (UI revamp S6, US-E7):
 * `/admin/messaging?tab=history` opens History, a reload stays there, and the
 * link can be shared. The first tab has no `?tab=`, so the plain URL is
 * unchanged. Old links may name the tab another way (`legacyParam`, e.g.
 * Finance reports' `?mode=`); those still work and are tidied up on the next
 * change.
 */

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";

export function useUrlTab<T extends string>(
  tabs: readonly T[],
  fallback: T,
  options: { param?: string; legacyParam?: string } = {},
): [T, (tab: T) => void] {
  const { param = "tab", legacyParam } = options;
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const [tab, setTabState] = useState<T>(() => {
    const raw = params?.get(param) ?? (legacyParam ? params?.get(legacyParam) : null) ?? "";
    return (tabs as readonly string[]).includes(raw) ? (raw as T) : fallback;
  });

  const setTab = useCallback(
    (next: T) => {
      setTabState(next);
      const query = new URLSearchParams(params?.toString() ?? "");
      if (legacyParam) query.delete(legacyParam);
      if (next === fallback) query.delete(param);
      else query.set(param, next);
      const qs = query.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, router, pathname, param, legacyParam, fallback],
  );

  return [tab, setTab];
}
