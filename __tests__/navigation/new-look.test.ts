/**
 * UI revamp S2: the new look's menus, Settings and "Go to a page", from the
 * registry. Stories US-A1, A3, A5, A7, B1–B4 (UI_REVAMP/01_SPRINT_PLAN.md).
 */

import { describe, expect, it } from "vitest";

import {
  ALL_NAV_ENTRIES,
  NEW_ADMIN_BOTTOM,
  NEW_SIDEBAR_GROUPS,
  SETTINGS_HUB_SECTIONS,
  canSeeEntry,
  hasSettings,
  isSettingsPath,
  newAdminSidebar,
  pageTabs,
  searchNav,
  settingsSections,
  tabParentFor,
  visiblePlacements,
} from "@/lib/navigation/registry";
import { ROLE_FIXTURES, ROLE_NAMES } from "./role-fixtures";

const { admin, treasurer, departmentAdmin, recorder, clerk, contentAdmin } = ROLE_FIXTURES;
const labels = (sections: { label: string }[]) => sections.map((s) => s.label);
const names = (sections: { items: { name: string }[] }[]) => sections.flatMap((s) => s.items.map((i) => i.name));

describe("new admin sidebar (US-A1, US-A5)", () => {
  it("gives a staff admin the four daily-work groups, in order", () => {
    expect(labels(newAdminSidebar(admin))).toEqual([...NEW_SIDEBAR_GROUPS]);
  });

  it("holds no set-once pages: they live in Settings", () => {
    const shown = names(newAdminSidebar(admin));
    for (const name of ["Cash statement layout", "Catch-up windows", "Groups", "WhatsApp number", "Statement settings"]) {
      expect(shown).not.toContain(name);
    }
  });

  it("is much shorter than the classic sidebar for a staff admin", () => {
    // 16 daily-work links in the plan (§4), against 30 before.
    expect(names(newAdminSidebar(admin)).length).toBeLessThanOrEqual(16);
  });

  it.each(ROLE_NAMES)("%s only sees links their role may open, and no empty group", (name) => {
    const role = ROLE_FIXTURES[name];
    for (const section of newAdminSidebar(role)) {
      expect(section.items.length).toBeGreaterThan(0);
      for (const item of section.items) {
        const entry = ALL_NAV_ENTRIES.find((e) => e.id === item.id)!;
        expect(canSeeEntry(entry, role)).toBe(true);
      }
    }
  });

  it("a recorder gets no groups at all (Record giving is its own button)", () => {
    expect(newAdminSidebar(recorder)).toEqual([]);
  });
});

describe("Settings (US-B1, US-B3)", () => {
  it("the Settings page lists the six sections, ending with My preferences", () => {
    expect([...SETTINGS_HUB_SECTIONS]).toEqual([
      "Church structure",
      "People and roles",
      "Money",
      "WhatsApp and SMS",
      "Data tools",
      "My preferences",
    ]);
    expect(labels(settingsSections(admin))).toEqual(SETTINGS_HUB_SECTIONS.slice(0, 5));
  });

  it("a treasurer sees the cash statement layout but not the WhatsApp number (admins only)", () => {
    const shown = names(settingsSections(treasurer));
    expect(shown).toContain("Cash statement layout");
    expect(shown).not.toContain("WhatsApp number");
  });

  it.each([
    ["recorder", recorder],
    ["clerk", clerk],
  ])("a %s has no settings, so Settings is hidden", (_name, role) => {
    expect(hasSettings(role)).toBe(false);
  });

  it("a content admin's only setting is the Leaders list", () => {
    expect(names(settingsSections(contentAdmin))).toEqual(["Leaders"]);
  });

  it("a department admin sees only the settings their role allows", () => {
    for (const item of settingsSections(departmentAdmin).flatMap((s) => s.items)) {
      expect(canSeeEntry(ALL_NAV_ENTRIES.find((e) => e.id === item.id)!, departmentAdmin)).toBe(true);
    }
  });

  it("old saved links of settings pages draw inside the Settings frame (US-B4)", () => {
    expect(isSettingsPath("/admin/statement-settings")).toBe(true);
    expect(isSettingsPath("/admin/categories/7/purposes")).toBe(true);
    expect(isSettingsPath("/admin/settings/whatsapp")).toBe(true);
    expect(isSettingsPath("/admin/contributions")).toBe(false);
    expect(isSettingsPath("/admin/members")).toBe(false);
  });
});

describe("Go to a page and Settings search (US-A3, US-B2)", () => {
  it('"mpesa" finds the M-Pesa inbox first', () => {
    expect(searchNav("mpesa", treasurer)[0]?.name).toBe("M-Pesa inbox");
  });

  it("finds pages by their old classic names too", () => {
    expect(searchNav("statement settings", treasurer).map((r) => r.name)).toContain("Cash statement layout");
    expect(searchNav("collection sessions", treasurer)[0]?.name).toBe("Cash handover");
  });

  it('settings search for "statement" shows the cash statement layout, and only settings', () => {
    const results = searchNav("statement", admin, { area: "settings" });
    expect(results[0]?.name).toBe("Cash statement layout");
    expect(results.every((r) => r.where.startsWith("Settings"))).toBe(true);
  });

  it.each(ROLE_NAMES)("%s never gets a result their role cannot open", (name) => {
    const role = ROLE_FIXTURES[name];
    for (const query of ["a", "e", "mpesa", "report", "settings", "whatsapp", "members", "record"]) {
      for (const result of searchNav(query, role, { limit: 100 })) {
        expect(canSeeEntry(ALL_NAV_ENTRIES.find((e) => e.id === result.id)!, role)).toBe(true);
      }
    }
  });

  it("an empty box finds nothing, and the same page is never listed twice", () => {
    expect(searchNav("   ", admin)).toEqual([]);
    const hrefs = searchNav("members", admin, { limit: 100 }).map((r) => r.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});

describe("phone bar and page tabs (US-A7)", () => {
  it("a treasurer's bar holds Home, Record, M-Pesa and Members", () => {
    expect(visiblePlacements(NEW_ADMIN_BOTTOM, treasurer, "new").map((i) => i.name)).toEqual([
      "Home",
      "Record",
      "M-Pesa",
      "Members",
    ]);
  });

  it("leaves out what a role may not open", () => {
    expect(visiblePlacements(NEW_ADMIN_BOTTOM, recorder, "new").map((i) => i.name)).toEqual(["Record"]);
  });

  it("Members shows All · Duplicates · Merge history to someone who may merge", () => {
    expect(tabParentFor("/admin/members/merge")).toBe("members");
    expect(pageTabs("members", admin).map((t) => t.name)).toEqual(["All", "Duplicates", "Merge history"]);
  });

  it.each(ROLE_NAMES)("%s never gets a strip with a single tab", (name) => {
    expect(pageTabs("members", ROLE_FIXTURES[name]).length).not.toBe(1);
  });

  it("pages that are not tabs have no tab strip", () => {
    expect(tabParentFor("/admin/contributions")).toBeUndefined();
  });
});
