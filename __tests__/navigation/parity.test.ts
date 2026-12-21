/**
 * UI revamp S1, parity: whatever look a person uses, they can reach exactly
 * the same pages (ADR-0028: the new look moves menus, never permissions or
 * URLs). Plus the rules that keep the registry honest.
 */

import { describe, expect, it } from "vitest";

import { canAccessFeatureFor } from "@/lib/navigation/role-access";
import {
  ALL_NAV_ENTRIES,
  CLASSIC_ADMIN_BOTTOM,
  CLASSIC_ADMIN_SIDEBAR,
  NEW_SIDEBAR_GROUPS,
  SETTINGS_SECTIONS,
  entriesFor,
  reachableAdminHrefs,
  visiblePlacements,
} from "@/lib/navigation/registry";
import { ROLE_FIXTURES, ROLE_NAMES } from "./role-fixtures";

describe("permission parity between the classic and new looks", () => {
  it.each(ROLE_NAMES)("%s reaches the same pages in both looks", (name) => {
    const role = ROLE_FIXTURES[name];
    expect([...reachableAdminHrefs("new", role)].sort()).toEqual([...reachableAdminHrefs("classic", role)].sort());
  });

  it.each(ROLE_NAMES)("%s: every page on the classic phone bar is also in the classic sidebar", (name) => {
    const role = ROLE_FIXTURES[name];
    const sidebar = reachableAdminHrefs("classic", role);
    const bottom = [...CLASSIC_ADMIN_BOTTOM.primary, ...CLASSIC_ADMIN_BOTTOM.more];
    for (const item of visiblePlacements(bottom, role)) expect(sidebar).toContain(item.href);
  });

  it("a person with no admin role reaches no admin page in either look", () => {
    expect(reachableAdminHrefs("classic", ROLE_FIXTURES.member).size).toBe(0);
    expect(reachableAdminHrefs("new", ROLE_FIXTURES.member).size).toBe(0);
  });

  it("the Settings hub shows only when the person can open at least one setting", () => {
    expect(entriesFor("new", ROLE_FIXTURES.admin).some((e) => e.id === "settings")).toBe(true);
    expect(entriesFor("new", ROLE_FIXTURES.recorder).some((e) => e.id === "settings")).toBe(false);
    expect(entriesFor("classic", ROLE_FIXTURES.admin).some((e) => e.id === "settings")).toBe(false);
  });
});

describe("registry rules", () => {
  const admin = ALL_NAV_ENTRIES.filter((e) => e.shell === "admin");

  it("ids are unique", () => {
    const ids = ALL_NAV_ENTRIES.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every admin destination appears in the classic sidebar (nothing is new-only except containers and tabs)", () => {
    const placed = new Set(CLASSIC_ADMIN_SIDEBAR.flatMap((g) => g.items.flatMap((i) => [i.id, ...(i.children ?? []).map((c) => c.id)])));
    // New-only tabs (S6) are pages classic reaches another way: Church content's cards,
    // or its own sidebar link (WhatsApp posts). A new-only page made of tabs is no page of its own.
    const newOnlyTab = (e: (typeof admin)[number]) => e.newOnly && (!!e.newParent || !!e.tabs);
    for (const entry of admin.filter((e) => !e.container && !newOnlyTab(e))) expect(placed, entry.id).toContain(entry.id);
    for (const entry of admin.filter((e) => e.newOnly && e.newParent)) {
      const classicPage = admin.some((other) => other.href === entry.href && !other.newOnly) || placed.has(entry.newParent!);
      expect(classicPage, entry.id).toBe(true);
    }
  });

  it("in the new look every daily-work page has a sidebar group or a parent tab, and every setting a section", () => {
    for (const entry of admin.filter((e) => !e.container && !e.classicOnly && e.id !== "home" && e.id !== "record")) {
      if (entry.area === "feature") {
        const ok = (entry.group?.new && (NEW_SIDEBAR_GROUPS as readonly string[]).includes(entry.group.new)) || !!entry.newParent;
        expect(ok, entry.id).toBe(true);
      } else {
        expect(SETTINGS_SECTIONS as readonly string[], entry.id).toContain(entry.group?.new);
      }
    }
  });

  it("the new sidebar has at most 16 daily-work links for a full admin (plan §4)", () => {
    const sidebar = entriesFor("new", ROLE_FIXTURES.admin, "feature").filter((e) => !e.newParent);
    expect(sidebar.length).toBeLessThanOrEqual(16 + 2); // + Home and Record giving
  });

  it("feature names used by the registry are ones canAccessFeature understands", () => {
    for (const entry of admin.filter((e) => e.feature)) {
      expect(() => canAccessFeatureFor(ROLE_FIXTURES.admin, entry.feature!)).not.toThrow();
    }
  });

  it("URLs never move: every href is an absolute path", () => {
    for (const entry of ALL_NAV_ENTRIES) expect(entry.href.startsWith("/"), entry.id).toBe(true);
  });
});
