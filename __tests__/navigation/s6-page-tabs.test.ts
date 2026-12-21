/**
 * UI revamp S6: pages made of tabs in the new look (US-E7, US-B5, US-B6).
 * URLs never move; menus link to the first tab a person may open.
 */
import { describe, expect, it } from "vitest";

import {
  isCurrentItem,
  isSettingsPath,
  newAdminSidebar,
  pageTabs,
  reachableAdminHrefs,
  searchNav,
  settingsSections,
  tabParentFor,
} from "@/lib/navigation/registry";
import { CAMPAIGN_TABS, CAMPAIGN_TAB_GROUPS } from "@/components/campaigns/admin/campaign-tabs";
import { ROLE_FIXTURES } from "./role-fixtures";

const admin = ROLE_FIXTURES.admin;
const item = (sections: ReturnType<typeof newAdminSidebar>, name: string) =>
  sections.flatMap((s) => s.items).find((i) => i.name === name);

describe("Church content is one page with tabs", () => {
  it("the sidebar opens Announcements and stays current on every content tab and the old card page", () => {
    const content = item(newAdminSidebar(admin), "Church content")!;
    expect(content.href).toBe("/admin/announcements");
    for (const href of ["/admin/devotionals", "/admin/events", "/admin/youtube", "/admin/content"]) {
      expect(isCurrentItem(content, href), href).toBe(true);
    }
    expect(isCurrentItem(content, "/admin/prayers")).toBe(false);
  });

  it("the tabs are Announcements · Devotionals · Events · Videos", () => {
    expect(tabParentFor("/admin/events")).toBe("content");
    expect(pageTabs("content", admin).map((t) => t.name)).toEqual(["Announcements", "Devotionals", "Events", "Videos"]);
  });
});

describe("Settings › WhatsApp (US-B5)", () => {
  it("is one item with Number · Default posts · Post profiles for an admin", () => {
    const all = settingsSections(admin).flatMap((s) => s.items);
    expect(all.filter((i) => i.name === "WhatsApp")).toHaveLength(1);
    expect(all.map((i) => i.name)).not.toContain("Post profiles");
    expect(pageTabs("settings.whatsapp", admin).map((t) => t.name)).toEqual(["Number", "Default posts", "Post profiles"]);
  });

  it("the totals post defaults draw inside Settings and are no longer a sidebar link", () => {
    expect(isSettingsPath("/admin/whatsapp-posts")).toBe(true);
    expect(item(newAdminSidebar(admin), "WhatsApp posts")).toBeUndefined();
  });

  it("is found by its old names", () => {
    expect(searchNav("whatsapp posts", admin, { area: "settings" }).map((r) => r.href)).toContain("/admin/whatsapp-posts");
    expect(searchNav("whatsapp", admin, { area: "settings" }).map((r) => r.name)).not.toContain("WhatsApp");
  });
});

describe("Settings › People and roles (US-B6)", () => {
  it("department admins and leaders are one item with two tabs", () => {
    const people = settingsSections(admin).find((s) => s.label === "People and roles")!;
    expect(people.items.map((i) => i.name)).toContain("Admins and leaders");
    expect(pageTabs("settings.people", admin).map((t) => t.name)).toEqual(["Department admins", "Leaders"]);
  });

  it("someone who may open only one tab sees that page under its own name, with no tab strip", () => {
    const names = settingsSections(ROLE_FIXTURES.contentAdmin).flatMap((s) => s.items.map((i) => i.name));
    expect(names).toEqual(["Leaders"]);
    expect(pageTabs("settings.people", ROLE_FIXTURES.contentAdmin)).toEqual([]);
  });
});

describe("parity still holds", () => {
  it("every role reaches the same pages in both looks", () => {
    for (const role of Object.values(ROLE_FIXTURES)) {
      expect([...reachableAdminHrefs("new", role)].sort()).toEqual([...reachableAdminHrefs("classic", role)].sort());
    }
  });
});

describe("campaign detail tab groups", () => {
  it("every tab is in exactly one group: Run · Money · Settings", () => {
    const grouped = CAMPAIGN_TAB_GROUPS.flatMap((g) => g.tabs);
    expect([...grouped].sort()).toEqual(CAMPAIGN_TABS.map((t) => t.value).sort());
    expect(CAMPAIGN_TAB_GROUPS.map((g) => g.label)).toEqual(["Run", "Money", "Settings"]);
  });
});
