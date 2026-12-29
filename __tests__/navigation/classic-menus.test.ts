/**
 * UI revamp S1: the classic menus are now built from the navigation registry.
 * They must be exactly the menus they replaced. The "legacy" lists below are
 * copied from the hand-written menus on main before S1 (admin-layout.tsx,
 * admin-bottom-nav.tsx, member-layout.tsx, bottom-nav.tsx) and compared, for
 * every kind of person, item by item: name, link, icon, feature, submenu.
 */

import { describe, expect, it } from "vitest";
import {
  ArrowLeftRight, Baby, Bell, BookOpen, Calendar, CalendarClock, ClipboardList, Coins, DollarSign, FileText,
  FolderOpen, GitMerge, HandCoins, Heart, History, Home, Info, LayoutDashboard, MessageCircle, MessageSquare,
  Newspaper, NotebookPen, Palette, Receipt, ReceiptText, Settings2, Shield, Smartphone, Target, Trophy, Upload, UserRound,
  Users, UsersRound, Video,
} from "lucide-react";

import { visibleNavGroups, type NavGroup } from "@/components/layouts/sidebar-nav";
import type { UserRoleInfo } from "@/lib/hooks/use-user-role";
import { classicAdminSidebarGroups } from "@/lib/navigation/classic-menus";
import {
  CLASSIC_ADMIN_BOTTOM,
  CLASSIC_MEMBER_SIDEBAR,
  MEMBER_BOTTOM,
  resolvePlacement,
  visiblePlacements,
} from "@/lib/navigation/registry";
import {
  canAccessAdminFor,
  canAccessContentFor,
  canAccessFeatureFor,
  isPureClerkFor,
  isPureRecorderFor,
} from "@/lib/navigation/role-access";
import { ROLE_FIXTURES, ROLE_NAMES } from "./role-fixtures";

// ── Legacy menus (main @ f00cb56), kept only for this comparison ─────────

function legacyAdminSidebar(role: UserRoleInfo): NavGroup[] {
  const { isAdmin, isTreasurer } = role;
  const all: NavGroup[] = [
    {
      items: [
        { name: "Overview", href: "/admin", icon: LayoutDashboard, feature: "overview" },
        { name: "Contributions", href: "/admin/contributions", icon: DollarSign, feature: "contributions" },
        {
          name: "Members", href: "/admin/members", icon: Users, feature: "members",
          children: [
            { name: "All members", href: "/admin/members", icon: Users, feature: "members" },
            { name: "Merge duplicates", href: "/admin/members/merge", icon: GitMerge, feature: "member-merge" },
            { name: "Recent merges", href: "/admin/members/merges", icon: History, feature: "member-merge" },
            { name: "Import", href: "/admin/members/import", icon: Upload, feature: "members" },
            { name: "Families", href: "/admin/members/family-import", icon: Baby, feature: "family-links" },
            // Added after the registry (Dec 2026).
            { name: "Church roll", href: "/admin/members/church-roll", icon: BookOpen, feature: "members" },
          ],
        },
        { name: "Record giving", href: "/record", icon: NotebookPen, feature: "record" },
      ],
    },
    {
      label: "Finance",
      items: [
        { name: "Reports", href: "/admin/reports", icon: FileText, feature: "reports" },
        { name: "Receipts", href: "/admin/receipts", icon: ReceiptText, feature: "receipts" },
        { name: "Expenses", href: "/admin/expenses", icon: Receipt, feature: "expenses" },
        { name: "Fund transfers", href: "/admin/transfers", icon: ArrowLeftRight, feature: "expenses" },
        { name: "M-Pesa payments", href: "/admin/c2b-transactions", icon: Smartphone, feature: "c2b-transactions" },
        { name: "Catch-up windows", href: "/admin/catch-up-windows", icon: CalendarClock, feature: "catch-up-windows" },
        { name: "Collection sessions", href: "/admin/collection-sessions", icon: Coins, feature: "collection-sessions" },
        ...((isAdmin || isTreasurer) ? [{ name: "Statement settings", href: "/admin/statement-settings", icon: Settings2, feature: "reports" as const }] : []),
      ],
    },
    {
      label: "Fundraising",
      items: [
        { name: "Campaigns", href: "/admin/campaigns", icon: Target, feature: "campaigns" },
        { name: "Pledges", href: "/admin/pledges", icon: HandCoins, feature: "pledges" },
        { name: "Post profiles", href: "/admin/whatsapp-profiles", icon: MessageCircle, feature: "campaigns" },
      ],
    },
    {
      label: "Organisation",
      items: [
        { name: "Departments", href: "/admin/categories", icon: FolderOpen, feature: "categories" },
        { name: "Groups", href: "/admin/groups", icon: UserRound, feature: "groups" },
        { name: "Dept. Admins", href: "/admin/category-admins", icon: Shield, feature: "category-admins" },
        // Added on purpose in UI revamp S3 (not on main before S1): admins set the look for everyone.
        ...(isAdmin ? [{ name: "Look for everyone", href: "/admin/settings/look", icon: Palette, feature: "overview" as const }] : []),
        { name: "Department Reports", href: "/admin/department-reports", icon: ClipboardList, feature: "department-reports", asLink: true },
      ],
    },
    {
      label: "Engagement",
      items: [
        { name: "Church Content", href: "/admin/content", icon: Newspaper, feature: "content" },
        { name: "Leaders", href: "/admin/leaders", icon: UsersRound, feature: "leaders" },
        { name: "Messaging", href: "/admin/messaging", icon: MessageSquare, feature: "messaging" },
        ...(isAdmin ? [{ name: "WhatsApp posts", href: "/admin/whatsapp-posts", icon: MessageCircle, feature: "messaging" as const }] : []),
        ...(isAdmin ? [{ name: "WhatsApp number", href: "/admin/settings/whatsapp", icon: Smartphone, feature: "messaging" as const }] : []),
        { name: "Prayers", href: "/admin/prayers", icon: Heart, feature: "prayers" },
      ],
    },
  ];
  return visibleNavGroups(all, (feature) => canAccessFeatureFor(role, feature));
}

interface LegacyLink { href: string; label: string; icon: unknown }

function legacyAdminBottom(role: UserRoleInfo): { primary: LegacyLink[]; more: LegacyLink[] } {
  const primaryAdminLinks: LegacyLink[] = [
    { href: "/admin", label: "Overview", icon: LayoutDashboard },
    { href: "/admin/contributions", label: "Funds", icon: DollarSign },
    { href: "/admin/members", label: "Members", icon: Users },
    { href: "/admin/reports", label: "Reports", icon: FileText },
  ];
  const recordLink = { href: "/record", label: "Record giving", icon: NotebookPen };
  const departmentReportsLink = { href: "/admin/department-reports", label: "Department Reports", icon: ClipboardList };
  const moreAdminLinks: LegacyLink[] = [
    recordLink,
    { href: "/admin/receipts", label: "Receipts", icon: ReceiptText },
    { href: "/admin/transfers", label: "Fund transfers", icon: ArrowLeftRight },
    { href: "/admin/categories", label: "Departments", icon: FolderOpen },
    { href: "/admin/groups", label: "Groups", icon: UserRound },
    { href: "/admin/category-admins", label: "Dept. Admins", icon: Shield },
    departmentReportsLink,
    { href: "/admin/c2b-transactions", label: "M-Pesa payments", icon: Smartphone },
    { href: "/admin/catch-up-windows", label: "Catch-up windows", icon: CalendarClock },
    { href: "/admin/collection-sessions", label: "Collection sessions", icon: Coins },
    { href: "/admin/content", label: "Content", icon: Newspaper },
    { href: "/admin/messaging", label: "Messaging", icon: MessageSquare },
    { href: "/admin/whatsapp-posts", label: "WhatsApp posts", icon: MessageCircle },
    { href: "/admin/prayers", label: "Prayers", icon: Heart },
  ];
  const featureMap: Record<string, string> = {
    "/admin": "overview", "/admin/contributions": "contributions", "/admin/members": "members",
    "/admin/reports": "reports", "/admin/categories": "categories", "/admin/groups": "groups",
    "/admin/category-admins": "category-admins", "/admin/c2b-transactions": "c2b-transactions",
    "/admin/content": "content", "/admin/messaging": "messaging", "/admin/prayers": "prayers", "/record": "record",
    "/admin/catch-up-windows": "catch-up-windows", "/admin/collection-sessions": "collection-sessions",
    "/admin/receipts": "receipts", "/admin/transfers": "expenses", "/admin/department-reports": "department-reports",
  };
  const can = (href: string) => canAccessFeatureFor(role, featureMap[href] as never);
  const pureRecorder = isPureRecorderFor(role);
  const pureClerk = isPureClerkFor(role);
  return {
    primary: pureRecorder ? [recordLink] : pureClerk ? [departmentReportsLink] : primaryAdminLinks.filter((l) => can(l.href)),
    more: pureRecorder || pureClerk ? [] : moreAdminLinks.filter((l) => (l.href === "/admin/whatsapp-posts" ? !!role.isAdmin : can(l.href))),
  };
}

function legacyMemberSidebar(role: UserRoleInfo | undefined) {
  const main = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Profile", href: "/profile", icon: UserRound },
    { name: "Give", href: "/contribute", icon: Heart },
    { name: "My pledges", href: "/pledges", icon: HandCoins },
    { name: "Champion pages", href: "/champion", icon: Trophy },
    { name: "Prayer Request", href: "/prayers/new", icon: Heart },
    { name: "Family", href: "/profile/family", icon: Users },
    { name: "About", href: "/about", icon: Info },
  ];
  const canAccessAdmin = canAccessAdminFor(role);
  const writesOrReadsReports = !!role?.isClerk || (role?.ledDepartmentIds?.length ?? 0) > 0 || !!role?.writesReports;
  const shortcuts = [
    ...(canAccessAdmin ? [{ name: "Admin Panel", href: "/admin", icon: Shield }] : []),
    ...(role?.isRecorder || role?.isStaff ? [{ name: "Record giving", href: "/record", icon: NotebookPen }] : []),
    ...(canAccessContentFor(role) ? [{ name: "Church Content", href: "/admin/content", icon: Newspaper }] : []),
    ...(!canAccessAdmin && writesOrReadsReports
      ? [{ name: "Department Reports", href: "/admin/department-reports", icon: ClipboardList }]
      : []),
  ];
  return { main, shortcuts };
}

const legacyMemberBottom = {
  memberPrimary: [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/contribute", label: "Give", icon: HandCoins },
    { href: "/profile", label: "Profile", icon: UserRound },
  ],
  memberMore: [
    { href: "/prayers/new", label: "Prayer Request", icon: Heart },
    { href: "/profile/family", label: "Family", icon: Users },
    { href: "/announcements", label: "Announcements", icon: Bell },
    { href: "/devotionals", label: "Devotionals", icon: BookOpen },
  ],
  guestPrimary: [
    { href: "/", label: "Home", icon: Home },
    { href: "/contribute", label: "Give", icon: HandCoins },
    { href: "/events", label: "Events", icon: Calendar },
    { href: "/sermons", label: "Sermons", icon: Video },
  ],
  guestMore: [
    { href: "/announcements", label: "Announcements", icon: Bell },
    { href: "/devotionals", label: "Devotionals", icon: BookOpen },
  ],
};

// ── Comparisons ─────────────────────────────────────────────────────────

const links = (items: { href: string; name: string; icon: unknown }[]) =>
  items.map((i) => ({ href: i.href, label: i.name, icon: i.icon }));

describe("classic menus from the registry match the menus they replaced", () => {
  it.each(ROLE_NAMES)("admin sidebar: %s", (name) => {
    const role = ROLE_FIXTURES[name];
    expect(classicAdminSidebarGroups(role)).toEqual(legacyAdminSidebar(role));
  });

  it.each(ROLE_NAMES)("admin phone bar and More: %s", (name) => {
    const role = ROLE_FIXTURES[name];
    const legacy = legacyAdminBottom(role);
    const recordLink = resolvePlacement({ id: "record" }, "classic");
    const reportsLink = resolvePlacement({ id: "department-reports" }, "classic");
    const primary = isPureRecorderFor(role)
      ? [recordLink]
      : isPureClerkFor(role)
        ? [reportsLink]
        : visiblePlacements(CLASSIC_ADMIN_BOTTOM.primary, role);
    const more = isPureRecorderFor(role) || isPureClerkFor(role) ? [] : visiblePlacements(CLASSIC_ADMIN_BOTTOM.more, role);
    expect(links(primary)).toEqual(legacy.primary);
    expect(links(more)).toEqual(legacy.more);
  });

  it.each([...ROLE_NAMES, "signed out"])("member sidebar and admin shortcuts: %s", (name) => {
    const role = ROLE_FIXTURES[name];
    const legacy = legacyMemberSidebar(role);
    const pick = (items: { href: string; name: string; icon: unknown }[]) => items.map(({ href, name: n, icon }) => ({ name: n, href, icon }));
    expect(pick(visiblePlacements(CLASSIC_MEMBER_SIDEBAR.main, role))).toEqual(legacy.main);
    expect(pick(visiblePlacements(CLASSIC_MEMBER_SIDEBAR.shortcuts, role))).toEqual(legacy.shortcuts);
  });

  it("member and public phone bars", () => {
    expect(links(visiblePlacements(MEMBER_BOTTOM.member.primary, null))).toEqual(legacyMemberBottom.memberPrimary);
    expect(links(visiblePlacements(MEMBER_BOTTOM.member.more, null))).toEqual(legacyMemberBottom.memberMore);
    expect(links(visiblePlacements(MEMBER_BOTTOM.guest.primary, null))).toEqual(legacyMemberBottom.guestPrimary);
    expect(links(visiblePlacements(MEMBER_BOTTOM.guest.more, null))).toEqual(legacyMemberBottom.guestMore);
  });
});
