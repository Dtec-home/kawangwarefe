"use client";

/**
 * Home's "Needs attention" cards in the new look (UI revamp S2, US-A4):
 * payments to match, void requests, reports to review. Only work this person
 * may act on (the server counts 0 otherwise, and the link must be one they can
 * open). The same counts as the menu badges, from the same request.
 */

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";

import { useUserRole } from "@/lib/hooks/use-user-role";
import { ALL_NAV_ENTRIES, canSeeEntry, type NavBadge } from "@/lib/navigation/registry";
import { badgeText, useNavBadges } from "@/lib/navigation/use-nav-badges";

const ORDER: NavBadge[] = ["unmatchedC2b", "voidRequests", "reportsToReview"];

export function NeedsAttention() {
  const viewer = useUserRole();
  const badges = useNavBadges({ enabled: !viewer.loading && !!viewer.canAccessAdmin });
  if (viewer.loading) return null;

  const cards = ORDER.flatMap((badge) => {
    const entry = ALL_NAV_ENTRIES.find((e) => e.shell === "admin" && e.badge === badge && !e.newOnly);
    const count = badges[badge];
    if (!entry || count <= 0 || !canSeeEntry(entry, viewer)) return [];
    return [{ badge, count, href: entry.href, icon: entry.icon, page: entry.label.new }];
  });

  return (
    <section aria-labelledby="needs-attention" className="space-y-3">
      <h2 id="needs-attention" className="text-lg font-semibold">
        Needs attention
      </h2>
      {cards.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CheckCircle2 aria-hidden className="h-4 w-4 text-success" />
          Nothing is waiting for you right now.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map(({ badge, count, href, icon: Icon, page }) => (
            <li key={badge}>
              <Link
                href={href}
                className="flex items-center gap-3 rounded-xl border bg-card p-4 shadow-sm transition-colors hover:bg-accent"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-warning/15 text-foreground">
                  <Icon aria-hidden className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold">{badgeText(badge, count)}</span>
                  <span className="block text-sm text-muted-foreground">Open {page}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
