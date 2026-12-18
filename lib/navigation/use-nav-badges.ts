/**
 * Counts that need action, for the new look's menu badges and Home cards
 * (UI revamp S2, US-A4). One request (`navBadges`); the server answers 0 for
 * anything this person may not act on. Polls every 60 s, like the classic
 * Receipts badge. If the server can't be reached the badges just don't show.
 */

"use client";

import { gql, type TypedDocumentNode } from "@apollo/client";
import { useQuery } from "@apollo/client/react";

import type { NavBadge } from "@/lib/navigation/registry";

export type NavBadgeCounts = Record<NavBadge, number>;

export const NO_BADGES: NavBadgeCounts = { unmatchedC2b: 0, voidRequests: 0, reportsToReview: 0 };

export const GET_NAV_BADGES: TypedDocumentNode<{ navBadges: NavBadgeCounts }, Record<string, never>> = gql`
  query GetNavBadges {
    navBadges {
      unmatchedC2b
      voidRequests
      reportsToReview
    }
  }
`;

export const NAV_BADGE_POLL_MS = 60_000;

export function useNavBadges({ enabled }: { enabled: boolean }): NavBadgeCounts {
  const { data } = useQuery(GET_NAV_BADGES, {
    skip: !enabled,
    pollInterval: enabled ? NAV_BADGE_POLL_MS : undefined,
    fetchPolicy: "cache-and-network",
    errorPolicy: "ignore",
  });
  if (!enabled || !data?.navBadges) return NO_BADGES;
  return data.navBadges;
}

/** What a badge means, for screen readers and the Home cards. */
export function badgeText(badge: NavBadge, count: number): string {
  switch (badge) {
    case "unmatchedC2b":
      return count === 1 ? "1 payment to match" : `${count} payments to match`;
    case "voidRequests":
      return count === 1 ? "1 void request" : `${count} void requests`;
    case "reportsToReview":
      return count === 1 ? "1 report to review" : `${count} reports to review`;
  }
}
