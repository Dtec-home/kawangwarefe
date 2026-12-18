/**
 * The classic menus, built from the registry. They must match the menus they
 * replaced item for item; __tests__/navigation/classic-menus.test.ts compares
 * them with the old hand-written lists for every role.
 */

import type { NavGroup, NavItem } from "@/components/layouts/sidebar-nav";
import type { AdminFeature } from "@/lib/hooks/use-user-role";
import {
  CLASSIC_ADMIN_SIDEBAR,
  canSeeEntry,
  navEntry,
  resolvePlacement,
  type NavViewer,
  type Placement,
} from "@/lib/navigation/registry";

function toNavItem(placement: Placement): NavItem {
  const item = resolvePlacement(placement, "classic");
  return {
    name: item.name,
    href: item.href,
    icon: item.icon,
    // Every admin entry in the classic sidebar names its feature.
    feature: item.feature as AdminFeature,
    ...(item.asLink ? { asLink: true } : {}),
  };
}

/**
 * The classic admin sidebar for this person: items they may not open are left
 * out, a submenu left with one child becomes a plain item, and empty groups go.
 */
export function classicAdminSidebarGroups(role: NavViewer | undefined | null): NavGroup[] {
  return CLASSIC_ADMIN_SIDEBAR.map((group) => ({
    ...(group.label ? { label: group.label } : {}),
    items: group.items
      .filter((item) => canSeeEntry(navEntry(item.id), role))
      .map((item) => {
        const children = item.children
          ?.filter((child) => canSeeEntry(navEntry(child.id), role))
          .map(toNavItem);
        return children && children.length > 1
          ? { ...toNavItem(item), children }
          : { ...toNavItem(item), children: undefined };
      }),
  })).filter((group) => group.items.length > 0);
}
