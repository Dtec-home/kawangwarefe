"use client";

import { useRouter, usePathname } from "next/navigation";
import { MoreHorizontal, X } from "lucide-react";
import { useState } from "react";
import { useUserRole } from "@/lib/hooks/use-user-role";
import { usePendingVoidRequestCount } from "@/lib/hooks/use-pending-void-request-count";
import {
  CLASSIC_ADMIN_BOTTOM,
  resolvePlacement,
  visiblePlacements,
  type ResolvedNavItem,
} from "@/lib/navigation/registry";

// A pure recorder (or a pure clerk, R4) has a single destination.
const recordLink = resolvePlacement({ id: "record" }, "classic");
const departmentReportsLink = resolvePlacement({ id: "department-reports" }, "classic");

export function AdminBottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const viewer = useUserRole();
  const { isPureRecorder, isPureClerk, canVoidReceipts } = viewer;
  // T2.6 — pending receipt void requests (treasurer/admin only)
  const pendingVoidRequests = usePendingVoidRequestCount({ enabled: !!canVoidReceipts && !isPureRecorder });
  const [moreOpen, setMoreOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    return pathname.startsWith(href);
  };

  // From the navigation registry (UI revamp S1). A pure recorder (or a pure
  // clerk, R4) has a single destination — show it in the bar itself.
  const visiblePrimary: ResolvedNavItem[] = isPureRecorder
    ? [recordLink]
    : isPureClerk
      ? [departmentReportsLink]
      : visiblePlacements(CLASSIC_ADMIN_BOTTOM.primary, viewer);

  const visibleMore: ResolvedNavItem[] = isPureRecorder || isPureClerk
    ? []
    : visiblePlacements(CLASSIC_ADMIN_BOTTOM.more, viewer);

  return (
    <>
      {/* More menu overlay */}
      {moreOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setMoreOpen(false)}>
          <div
            className="absolute bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] left-0 right-0 bg-card border-t border-border shadow-2xl rounded-t-2xl p-4 space-y-1 animate-slide-up-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            {/* drag handle */}
            <div className="flex justify-center mb-1 -mt-1">
              <div className="w-10 h-1 rounded-full bg-muted-foreground/25" />
            </div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold">More</span>
              <button onClick={() => setMoreOpen(false)} className="p-2 rounded-lg hover:bg-muted transition-colors">
                <X className="h-4 w-4" />
              </button>
            </div>
            {visibleMore.map((link) => {
              const Icon = link.icon;
              return (
                <button
                  key={link.href}
                  onClick={() => {
                    setMoreOpen(false);
                    router.push(link.href);
                  }}
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors w-full text-left ${
                    isActive(link.href)
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {link.name}
                  {link.href === "/admin/receipts" && pendingVoidRequests > 0 && (
                    <span
                      className="ml-auto rounded-full bg-destructive px-1.5 py-0.5 text-xs font-semibold leading-none text-white"
                      aria-label={`${pendingVoidRequests} pending void requests`}
                    >
                      {pendingVoidRequests}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Bottom nav bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 lg:hidden bg-card border-t border-border safe-area-bottom">
        <div className="flex items-center justify-around h-16">
          {visiblePrimary.map((link) => {
            const Icon = link.icon;
            const active = isActive(link.href);
            return (
              <button
                key={link.href}
                onClick={() => router.push(link.href)}
                className={`flex flex-col items-center justify-center min-w-[3rem] py-1.5 px-2 transition-colors gap-0.5 ${
                  active ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <span className={`flex items-center justify-center w-10 h-6 rounded-full transition-all duration-200 ${
                  active ? "bg-primary/15" : ""
                }`}>
                  <Icon className={`h-5 w-5 ${active ? "stroke-[2.5]" : ""}`} />
                </span>
                <span className="text-xs font-medium leading-none">{link.name}</span>
              </button>
            );
          })}
          {visibleMore.length > 0 && (
            <button
              onClick={() => setMoreOpen(!moreOpen)}
              className={`flex flex-col items-center justify-center min-w-[3rem] py-1.5 px-2 transition-colors gap-0.5 ${
                moreOpen ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <span className={`relative flex items-center justify-center w-10 h-6 rounded-full transition-all duration-200 ${
                moreOpen ? "bg-primary/15" : ""
              }`}>
                <MoreHorizontal className="h-5 w-5" />
                {pendingVoidRequests > 0 && (
                  <span aria-hidden className="absolute right-1 top-0 size-2 rounded-full bg-destructive" />
                )}
              </span>
              <span className="text-xs font-medium leading-none">More</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
