/**
 * Navigation registry (UI revamp, ADR-0028, contract UI_REVAMP/02_CONTRACTS.md §3).
 *
 * Every place a person can go from a menu is listed ONCE in NAV_ENTRIES: its
 * URL, its name in each look, its icon, and who may see it. The menus
 * themselves are only orderings of entry ids (the "placements" further down):
 * the classic admin sidebar and phone bar, the classic member sidebar and
 * phone bar, and the new look's sidebar groups and Settings sections.
 *
 * URLs never change between looks (D5). The classic menus built from this file
 * must stay identical to the menus they replaced; the parity tests in
 * __tests__/navigation/ hold both rules.
 */

import type { ComponentType } from "react";
import {
  ArrowLeftRight,
  Baby,
  Bell,
  BellRing,
  BookOpen,
  Calendar,
  CalendarCheck,
  CalendarClock,
  CircleHelp,
  ClipboardList,
  Coins,
  DollarSign,
  FileText,
  FolderOpen,
  GitMerge,
  HandCoins,
  Heart,
  History,
  Home,
  Info,
  LayoutDashboard,
  MessageCircle,
  MessageCircleHeart,
  MessageSquare,
  Newspaper,
  NotebookPen,
  Palette,
  Receipt,
  ReceiptText,
  Settings,
  Settings2,
  Shield,
  Smartphone,
  Target,
  Trophy,
  Upload,
  UserRound,
  Users,
  UsersRound,
  Video,
} from "lucide-react";

import type { AdminFeature, UserRoleInfo } from "@/lib/hooks/use-user-role";
import {
  canAccessAdminFor,
  canAccessContentFor,
  canAccessFeatureFor,
} from "@/lib/navigation/role-access";
import type { UiLook } from "@/lib/ui-look/types";

export type NavIcon = ComponentType<{ className?: string }>;
export type NavArea = "feature" | "settings" | "account";
export type NavShell = "admin" | "member" | "public";
export type NavBadge = "unmatchedC2b" | "voidRequests" | "reportsToReview";

/** Groups of the new admin sidebar, in order. */
export const NEW_SIDEBAR_GROUPS = ["Giving", "Money", "Fundraising", "Communicate"] as const;
export type NewSidebarGroup = (typeof NEW_SIDEBAR_GROUPS)[number];

/** Sections of the new Settings hub, in order. */
export const SETTINGS_SECTIONS = [
  "Church structure",
  "People and roles",
  "Money",
  "WhatsApp and SMS",
  "Data tools",
] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

export interface NavEntry {
  /** Stable id, e.g. "contributions", "settings.statement". */
  id: string;
  /** Unchanged URL (D5). */
  href: string;
  label: { classic: string; new: string };
  icon: NavIcon;
  /** Daily work, a setting (new look: inside Settings), or the account menu. */
  area: NavArea;
  shell: NavShell;
  /** New look: sidebar group (feature) or Settings section (settings). */
  group?: { new?: NewSidebarGroup | SettingsSection };
  /** Checked with canAccessFeatureFor. */
  feature?: AdminFeature;
  /** Extra rule on top of `feature` (isAdmin, isTreasurer…). */
  allow?: (role: UserRoleInfo) => boolean;
  /** Extra words for "Go to a page" and Settings search (old names included). */
  keywords?: string[];
  badge?: NavBadge;
  /** New look: shown as a tab of this entry, not in the sidebar. */
  newParent?: string;
  /**
   * New look (S6): a page made of its tabs (the entries whose newParent is
   * this one). Menus link to the first tab this person may open, and mark it
   * current on any of them; hidden when no tab is left.
   */
  tabs?: boolean;
  /** Exists only in one look (merged pages, retired items, containers). */
  newOnly?: boolean;
  classicOnly?: boolean;
  /** A page that only lists other entries (the Settings hub); not a destination of its own. */
  container?: boolean;
  /** Render as a real link (`<a href>`). UI test contract for Department Reports. */
  asLink?: boolean;
}

const isAdminOrTreasurer = (r: UserRoleInfo) => !!(r.isAdmin || r.isTreasurer);
const isAdminOnly = (r: UserRoleInfo) => !!r.isAdmin;

const ENTRIES: NavEntry[] = [
  // ── Admin: daily work ──────────────────────────────────────────────────
  { id: "home", href: "/admin", label: { classic: "Overview", new: "Home" }, icon: LayoutDashboard,
    area: "feature", shell: "admin", feature: "overview", keywords: ["overview", "dashboard", "home"] },
  { id: "record", href: "/record", label: { classic: "Record giving", new: "Record giving" }, icon: NotebookPen,
    area: "feature", shell: "admin", feature: "record", keywords: ["cash", "envelope", "offering", "manual entry"] },
  { id: "contributions", href: "/admin/contributions", label: { classic: "Contributions", new: "Contributions" }, icon: DollarSign,
    area: "feature", shell: "admin", group: { new: "Giving" }, feature: "contributions", keywords: ["funds", "giving", "tithe"] },
  { id: "c2b", href: "/admin/c2b-transactions", label: { classic: "M-Pesa payments", new: "M-Pesa inbox" }, icon: Smartphone,
    area: "feature", shell: "admin", group: { new: "Giving" }, feature: "c2b-transactions", badge: "unmatchedC2b",
    keywords: ["c2b", "pay bill", "paybill", "mpesa", "unmatched", "stk"] },
  { id: "receipts", href: "/admin/receipts", label: { classic: "Receipts", new: "Receipts" }, icon: ReceiptText,
    area: "feature", shell: "admin", group: { new: "Giving" }, feature: "receipts", badge: "voidRequests",
    keywords: ["void", "reprint"] },
  { id: "sessions", href: "/admin/collection-sessions", label: { classic: "Collection sessions", new: "Cash handover" }, icon: Coins,
    area: "feature", shell: "admin", group: { new: "Giving" }, feature: "collection-sessions",
    keywords: ["collection sessions", "cash", "count", "handover"] },
  { id: "members", href: "/admin/members", label: { classic: "Members", new: "Members" }, icon: Users,
    area: "feature", shell: "admin", group: { new: "Giving" }, feature: "members", keywords: ["people", "directory"] },
  { id: "members.all", href: "/admin/members", label: { classic: "All members", new: "All" }, icon: Users,
    area: "feature", shell: "admin", feature: "members", newParent: "members" },
  { id: "members.merge", href: "/admin/members/merge", label: { classic: "Merge duplicates", new: "Duplicates" }, icon: GitMerge,
    area: "feature", shell: "admin", feature: "member-merge", newParent: "members", keywords: ["merge", "duplicate"] },
  { id: "members.merges", href: "/admin/members/merges", label: { classic: "Recent merges", new: "Merge history" }, icon: History,
    area: "feature", shell: "admin", feature: "member-merge", newParent: "members", keywords: ["undo merge"] },
  { id: "expenses", href: "/admin/expenses", label: { classic: "Expenses", new: "Expenses" }, icon: Receipt,
    area: "feature", shell: "admin", group: { new: "Money" }, feature: "expenses", keywords: ["payout", "approve", "kcb"] },
  { id: "transfers", href: "/admin/transfers", label: { classic: "Fund transfers", new: "Fund transfers" }, icon: ArrowLeftRight,
    area: "feature", shell: "admin", group: { new: "Money" }, feature: "expenses", keywords: ["move money", "reallocate"] },
  { id: "reports", href: "/admin/reports", label: { classic: "Reports", new: "Finance reports" }, icon: FileText,
    area: "feature", shell: "admin", group: { new: "Money" }, feature: "reports",
    keywords: ["reports", "cash statement", "export", "totals"] },
  { id: "department-reports", href: "/admin/department-reports", label: { classic: "Department Reports", new: "Department reports" },
    icon: ClipboardList, area: "feature", shell: "admin", group: { new: "Money" }, feature: "department-reports",
    badge: "reportsToReview", asLink: true, keywords: ["yearly report", "clerk"] },
  { id: "campaigns", href: "/admin/campaigns", label: { classic: "Campaigns", new: "Campaigns" }, icon: Target,
    area: "feature", shell: "admin", group: { new: "Fundraising" }, feature: "campaigns", keywords: ["harambee", "fundraising"] },
  { id: "pledges", href: "/admin/pledges", label: { classic: "Pledges", new: "Pledges" }, icon: HandCoins,
    area: "feature", shell: "admin", group: { new: "Fundraising" }, feature: "pledges" },
  { id: "messaging", href: "/admin/messaging", label: { classic: "Messaging", new: "Messages" }, icon: MessageSquare,
    area: "feature", shell: "admin", group: { new: "Communicate" }, feature: "messaging", keywords: ["sms", "bulk sms"] },
  // S6 (US-B5): the page holds the church defaults only, so the new look keeps it in Settings › WhatsApp.
  { id: "whatsapp-posts", href: "/admin/whatsapp-posts", label: { classic: "WhatsApp posts", new: "WhatsApp posts" }, icon: MessageCircle,
    area: "feature", shell: "admin", feature: "messaging", allow: isAdminOnly, classicOnly: true },
  { id: "content", href: "/admin/content", label: { classic: "Church Content", new: "Church content" }, icon: Newspaper,
    area: "feature", shell: "admin", group: { new: "Communicate" }, feature: "content", tabs: true,
    keywords: ["announcements", "devotionals", "events", "videos", "sermons"] },
  // S6 (US-E7): Church content is one page with tabs in the new look; classic keeps its card page.
  { id: "content.announcements", href: "/admin/announcements", label: { classic: "Announcements", new: "Announcements" },
    icon: Bell, area: "feature", shell: "admin", feature: "content", newParent: "content", newOnly: true },
  { id: "content.devotionals", href: "/admin/devotionals", label: { classic: "Devotionals", new: "Devotionals" },
    icon: BookOpen, area: "feature", shell: "admin", feature: "content", newParent: "content", newOnly: true },
  { id: "content.events", href: "/admin/events", label: { classic: "Events", new: "Events" },
    icon: Calendar, area: "feature", shell: "admin", feature: "content", newParent: "content", newOnly: true },
  { id: "content.videos", href: "/admin/youtube", label: { classic: "YouTube Videos", new: "Videos" },
    icon: Video, area: "feature", shell: "admin", feature: "content", newParent: "content", newOnly: true,
    keywords: ["youtube", "sermons"] },
  { id: "prayers", href: "/admin/prayers", label: { classic: "Prayers", new: "Prayers" }, icon: Heart,
    area: "feature", shell: "admin", group: { new: "Communicate" }, feature: "prayers", keywords: ["prayer requests"] },

  // ── Admin: settings (new look: inside Settings) ────────────────────────
  { id: "settings", href: "/admin/settings", label: { classic: "Settings", new: "Settings" }, icon: Settings,
    area: "settings", shell: "admin", newOnly: true, container: true },
  { id: "settings.departments", href: "/admin/categories", label: { classic: "Departments", new: "Departments and purposes" },
    icon: FolderOpen, area: "settings", shell: "admin", group: { new: "Church structure" }, feature: "categories",
    keywords: ["departments", "categories", "purposes", "auto-split"] },
  { id: "settings.groups", href: "/admin/groups", label: { classic: "Groups", new: "Groups" }, icon: UserRound,
    area: "settings", shell: "admin", group: { new: "Church structure" }, feature: "groups" },
  // S6 (US-B6): department admins and leaders are one page with tabs in the new look.
  { id: "settings.people", href: "/admin/category-admins", label: { classic: "Admins and leaders", new: "Admins and leaders" },
    icon: Shield, area: "settings", shell: "admin", group: { new: "People and roles" }, newOnly: true, tabs: true },
  { id: "settings.department-admins", href: "/admin/category-admins", label: { classic: "Dept. Admins", new: "Department admins" },
    icon: Shield, area: "settings", shell: "admin", group: { new: "People and roles" }, feature: "category-admins",
    newParent: "settings.people", keywords: ["dept admins", "roles", "access"] },
  { id: "settings.leaders", href: "/admin/leaders", label: { classic: "Leaders", new: "Leaders" }, icon: UsersRound,
    area: "settings", shell: "admin", group: { new: "People and roles" }, feature: "leaders", newParent: "settings.people",
    keywords: ["about page", "website leaders"] },
  // S3 (US-C5, US-C6): the church default look and the counts. Admins only; in
  // classic too, so an admin can always undo a rollout setting.
  { id: "settings.look", href: "/admin/settings/look", label: { classic: "Look for everyone", new: "Look for everyone" },
    icon: Palette, area: "settings", shell: "admin", group: { new: "People and roles" }, feature: "overview", allow: isAdminOnly,
    keywords: ["classic", "new look", "rollout", "default look", "banner"] },
  { id: "settings.statement", href: "/admin/statement-settings", label: { classic: "Statement settings", new: "Cash statement layout" },
    icon: Settings2, area: "settings", shell: "admin", group: { new: "Money" }, feature: "reports", allow: isAdminOrTreasurer,
    keywords: ["statement", "columns", "local church budget"] },
  { id: "settings.catch-up", href: "/admin/catch-up-windows", label: { classic: "Catch-up windows", new: "Catch-up windows" },
    icon: CalendarClock, area: "settings", shell: "admin", group: { new: "Money" }, feature: "catch-up-windows",
    keywords: ["back date", "late entry"] },
  // S6 (US-B5): one WhatsApp page with three tabs in the new look.
  { id: "settings.whatsapp", href: "/admin/settings/whatsapp", label: { classic: "WhatsApp", new: "WhatsApp" },
    icon: MessageCircle, area: "settings", shell: "admin", group: { new: "WhatsApp and SMS" }, newOnly: true, tabs: true },
  { id: "settings.whatsapp-number", href: "/admin/settings/whatsapp", label: { classic: "WhatsApp number", new: "Number" },
    icon: Smartphone, area: "settings", shell: "admin", group: { new: "WhatsApp and SMS" }, feature: "messaging",
    allow: isAdminOnly, newParent: "settings.whatsapp", keywords: ["qr", "link whatsapp", "whatsapp number"] },
  { id: "settings.whatsapp-posts", href: "/admin/whatsapp-posts", label: { classic: "WhatsApp posts", new: "Default posts" },
    icon: MessageCircle, area: "settings", shell: "admin", group: { new: "WhatsApp and SMS" }, feature: "messaging",
    allow: isAdminOnly, newParent: "settings.whatsapp", newOnly: true,
    keywords: ["whatsapp posts", "totals post", "schedule", "announcements group"] },
  { id: "settings.post-profiles", href: "/admin/whatsapp-profiles", label: { classic: "Post profiles", new: "Post profiles" },
    icon: MessageCircle, area: "settings", shell: "admin", group: { new: "WhatsApp and SMS" }, feature: "campaigns",
    newParent: "settings.whatsapp", keywords: ["whatsapp post profiles"] },
  { id: "settings.import-members", href: "/admin/members/import", label: { classic: "Import", new: "Import members" }, icon: Upload,
    area: "settings", shell: "admin", group: { new: "Data tools" }, feature: "members", keywords: ["upload", "spreadsheet"] },
  { id: "settings.import-families", href: "/admin/members/family-import", label: { classic: "Families", new: "Import families" },
    icon: Baby, area: "settings", shell: "admin", group: { new: "Data tools" }, feature: "family-links",
    keywords: ["parents", "children"] },
  { id: "settings.church-roll", href: "/admin/members/church-roll", label: { classic: "Church roll", new: "Church roll" },
    icon: BookOpen, area: "settings", shell: "admin", group: { new: "Data tools" }, feature: "members",
    keywords: ["membership", "clerk's list", "church members", "auditor", "receipts by sms"] },

  // ── Member area ────────────────────────────────────────────────────────
  { id: "member.dashboard", href: "/dashboard", label: { classic: "Dashboard", new: "Home" }, icon: LayoutDashboard,
    area: "feature", shell: "member" },
  { id: "member.profile", href: "/profile", label: { classic: "Profile", new: "My profile" }, icon: UserRound,
    area: "account", shell: "member" },
  { id: "member.give", href: "/contribute", label: { classic: "Give", new: "Give" }, icon: Heart, area: "feature", shell: "member" },
  { id: "member.pledges", href: "/pledges", label: { classic: "My pledges", new: "Pledges" }, icon: HandCoins,
    area: "feature", shell: "member" },
  { id: "member.champion", href: "/champion", label: { classic: "Champion pages", new: "Raise funds" }, icon: Trophy,
    area: "account", shell: "member" },
  { id: "member.prayer", href: "/prayers/new", label: { classic: "Prayer Request", new: "Prayer request" }, icon: Heart,
    area: "account", shell: "member" },
  { id: "member.family", href: "/profile/family", label: { classic: "Family", new: "Family" }, icon: Users,
    area: "account", shell: "member" },
  { id: "member.about", href: "/about", label: { classic: "About", new: "About" }, icon: Info, area: "account", shell: "member" },
  { id: "member.announcements", href: "/announcements", label: { classic: "Announcements", new: "Announcements" }, icon: Bell,
    area: "feature", shell: "member" },
  { id: "member.devotionals", href: "/devotionals", label: { classic: "Devotionals", new: "Devotionals" }, icon: BookOpen,
    area: "feature", shell: "member" },
  // UI revamp S4: the new member look (US-D1, US-D2).
  { id: "member.history", href: "/history", label: { classic: "History", new: "History" }, icon: History,
    area: "feature", shell: "member", keywords: ["receipts", "my giving", "contributions"] },
  { id: "member.notifications", href: "/profile/notifications", label: { classic: "Notifications", new: "Notifications" },
    icon: BellRing, area: "account", shell: "member" },
  { id: "member.phones", href: "/profile#phones", label: { classic: "Phone numbers", new: "Phone numbers" }, icon: Smartphone,
    area: "account", shell: "member" },
  { id: "member.help", href: "/help", label: { classic: "Help", new: "Help" }, icon: CircleHelp, area: "account", shell: "member" },
  { id: "member.campaigns", href: "/campaigns", label: { classic: "Campaigns", new: "Campaigns" }, icon: Target,
    area: "feature", shell: "member" },
  // Admin shortcuts in the member area
  { id: "member.admin-panel", href: "/admin", label: { classic: "Admin Panel", new: "Admin panel" }, icon: Shield,
    area: "feature", shell: "member", allow: canAccessAdminFor },
  { id: "member.record", href: "/record", label: { classic: "Record giving", new: "Record giving" }, icon: NotebookPen,
    area: "feature", shell: "member", allow: (r) => !!(r.isRecorder || r.isStaff) },
  { id: "member.content", href: "/admin/content", label: { classic: "Church Content", new: "Church content" }, icon: Newspaper,
    area: "feature", shell: "member", allow: canAccessContentFor },
  // Clerks, scope-only leaders and report writers (ADR-0024) have no admin
  // panel but do write or read department reports.
  { id: "member.department-reports", href: "/admin/department-reports",
    label: { classic: "Department Reports", new: "Department reports" }, icon: ClipboardList, area: "feature", shell: "member",
    allow: (r) => !canAccessAdminFor(r) && (!!r.isClerk || (r.ledDepartmentIds?.length ?? 0) > 0 || !!r.writesReports) },

  // ── Public site (signed out) ───────────────────────────────────────────
  { id: "public.home", href: "/", label: { classic: "Home", new: "Home" }, icon: Home, area: "feature", shell: "public" },
  { id: "public.give", href: "/contribute", label: { classic: "Give", new: "Give" }, icon: HandCoins, area: "feature", shell: "public" },
  { id: "public.events", href: "/events", label: { classic: "Events", new: "Events" }, icon: Calendar, area: "feature", shell: "public" },
  { id: "public.sermons", href: "/sermons", label: { classic: "Sermons", new: "Sermons" }, icon: Video, area: "feature", shell: "public" },
];

export const NAV_ENTRIES: Readonly<Record<string, NavEntry>> = Object.freeze(
  Object.fromEntries(ENTRIES.map((entry) => [entry.id, entry])),
);

/** All entries, in registry order. */
export const ALL_NAV_ENTRIES: readonly NavEntry[] = ENTRIES;

export function navEntry(id: string): NavEntry {
  const entry = NAV_ENTRIES[id];
  if (!entry) throw new Error(`Unknown navigation entry "${id}"`);
  return entry;
}

/**
 * Who is looking at a menu: either the role the server returned, or what
 * `useUserRole()` returns (its flags plus its own `canAccessFeature`).
 */
export type NavViewer = UserRoleInfo | (Partial<UserRoleInfo> & { canAccessFeature: (feature: AdminFeature) => boolean });

function canOpenFeature(viewer: NavViewer, feature: AdminFeature): boolean {
  if ("canAccessFeature" in viewer && typeof viewer.canAccessFeature === "function") return viewer.canAccessFeature(feature);
  return canAccessFeatureFor(viewer as UserRoleInfo, feature);
}

/** May this person see this entry? (role rules only; looks are checked separately) */
export function canSeeEntry(entry: NavEntry, viewer: NavViewer | undefined | null): boolean {
  if (!viewer) return false;
  // A page made only of tabs (S6) has no rule of its own: it is there when one of its tabs is.
  if (entry.tabs && !entry.feature && !entry.allow) {
    return ENTRIES.some((tab) => tab.newParent === entry.id && canSeeEntry(tab, viewer));
  }
  if (entry.feature && !canOpenFeature(viewer, entry.feature)) return false;
  if (entry.allow && !entry.allow(viewer as UserRoleInfo)) return false;
  return true;
}

export function existsInLook(entry: NavEntry, look: UiLook): boolean {
  return look === "classic" ? !entry.newOnly : !entry.classicOnly;
}

/** Admin-shell entries this person sees in a look, optionally of one area. */
export function entriesFor(look: UiLook, role: NavViewer | undefined | null, area?: NavArea): NavEntry[] {
  return ENTRIES.filter(
    (entry) =>
      entry.shell === "admin" &&
      existsInLook(entry, look) &&
      (area === undefined || entry.area === area) &&
      canSeeEntry(entry, role) &&
      // A container (the Settings hub) is shown only when it has something in it.
      (!entry.container || ENTRIES.some((e) => e.area === "settings" && !e.container && canSeeEntry(e, role))),
  );
}

// ── Placements: the order each menu shows entries in ─────────────────────

/** One place in a menu: an entry, with this menu's own wording or icon where it differs. */
export interface Placement {
  id: string;
  label?: string;
  icon?: NavIcon;
}

export interface ClassicSidebarItemPlacement extends Placement {
  children?: Placement[];
}

export interface ClassicSidebarGroupPlacement {
  label?: string;
  items: ClassicSidebarItemPlacement[];
}

/** The classic admin sidebar, exactly as it was before the registry. */
export const CLASSIC_ADMIN_SIDEBAR: readonly ClassicSidebarGroupPlacement[] = [
  {
    items: [
      { id: "home" },
      { id: "contributions" },
      {
        id: "members",
        // F3 UX: merging lives with members (admins and treasurers only).
        children: [
          { id: "members.all" },
          { id: "members.merge" },
          { id: "members.merges" },
          { id: "settings.import-members" },
          { id: "settings.import-families" },
          { id: "settings.church-roll" },
        ],
      },
      { id: "record" },
    ],
  },
  {
    label: "Finance",
    items: [
      { id: "reports" },
      { id: "receipts" },
      { id: "expenses" },
      { id: "transfers" },
      { id: "c2b" },
      { id: "settings.catch-up" },
      { id: "sessions" },
      // S2/S4: LCB purpose and column order of the cash statement — treasurer and admin.
      { id: "settings.statement" },
    ],
  },
  {
    label: "Fundraising",
    items: [
      { id: "campaigns" },
      { id: "pledges" },
      // S6 (ADR-0020): reusable totals / long-list post profiles — whoever runs campaigns.
      { id: "settings.post-profiles" },
    ],
  },
  {
    label: "Organisation",
    items: [
      { id: "settings.departments" },
      { id: "settings.groups" },
      { id: "settings.department-admins" },
      // UI revamp S3: the look for everyone — admins only.
      { id: "settings.look" },
      // DR-6: yearly department reports — department leaders and staff.
      { id: "department-reports" },
    ],
  },
  {
    label: "Engagement",
    items: [
      { id: "content" },
      { id: "settings.leaders" },
      { id: "messaging" },
      // WA-3: the church WhatsApp totals posts — admins only (not treasurers or pastors).
      { id: "whatsapp-posts" },
      // S5: link the church WhatsApp number (QR) — admins only.
      { id: "settings.whatsapp-number" },
      { id: "prayers" },
    ],
  },
];

/** The classic admin phone bar and its More sheet. */
export const CLASSIC_ADMIN_BOTTOM = {
  primary: [
    { id: "home" },
    { id: "contributions", label: "Funds" },
    { id: "members" },
    { id: "reports" },
  ] as readonly Placement[],
  more: [
    { id: "record" },
    { id: "receipts" },
    { id: "transfers" },
    { id: "settings.departments" },
    { id: "settings.groups" },
    { id: "settings.department-admins" },
    { id: "department-reports" },
    { id: "c2b", label: "M-Pesa payments" },
    { id: "settings.catch-up" },
    { id: "sessions" },
    { id: "content", label: "Content" },
    { id: "messaging" },
    { id: "whatsapp-posts" },
    { id: "prayers" },
  ] as readonly Placement[],
};

/** The classic member sidebar: the member's own pages, then admin shortcuts. */
export const CLASSIC_MEMBER_SIDEBAR = {
  main: [
    { id: "member.dashboard" },
    { id: "member.profile" },
    { id: "member.give" },
    { id: "member.pledges" },
    { id: "member.champion" },
    { id: "member.prayer" },
    { id: "member.family" },
    { id: "member.about" },
  ] as readonly Placement[],
  shortcuts: [
    { id: "member.admin-panel" },
    { id: "member.record" },
    { id: "member.content" },
    { id: "member.department-reports" },
  ] as readonly Placement[],
};

/**
 * The new member look (UI revamp S4). Give and Prayer never share an icon
 * (US-D5): Give is a hand with coins, Pledges a calendar tick, Prayer a heart
 * in a speech bubble.
 */
const GIVE: Placement = { id: "member.give", icon: HandCoins };
const PLEDGES: Placement = { id: "member.pledges", icon: CalendarCheck };
const PRAYER: Placement = { id: "member.prayer", icon: MessageCircleHeart };
const CHURCH: readonly Placement[] = [
  { id: "member.campaigns" },
  { id: "member.announcements" },
  { id: "public.events" },
  { id: "public.sermons" },
  { id: "member.devotionals" },
  { id: "member.about" },
];
export const NEW_MEMBER_NAV = {
  /** Phone bottom bar; "Me" (a sheet) is added by the component, last. */
  bottom: [{ id: "member.dashboard" }, { id: "member.history" }, GIVE, PLEDGES] as readonly Placement[],
  /** Desktop sidebar: daily pages first. */
  main: [{ id: "member.dashboard" }, { id: "member.history" }, GIVE, PLEDGES] as readonly Placement[],
  /** "Me": my own things, then getting involved, then the church pages. */
  me: [
    { id: "member.profile" },
    { id: "member.family" },
    { id: "member.notifications" },
    { id: "member.phones" },
  ] as readonly Placement[],
  involved: [{ id: "member.champion" }, PRAYER] as readonly Placement[],
  church: CHURCH,
  shortcuts: [
    { id: "member.admin-panel" },
    { id: "member.record" },
    { id: "member.content" },
    { id: "member.department-reports" },
  ] as readonly Placement[],
};

/** Every page the new member menus link to, for the "you are here" mark. */
export const NEW_MEMBER_HREFS: readonly string[] = [
  ...NEW_MEMBER_NAV.main,
  ...NEW_MEMBER_NAV.me,
  ...NEW_MEMBER_NAV.involved,
  ...NEW_MEMBER_NAV.church,
  ...NEW_MEMBER_NAV.shortcuts,
  { id: "member.help" },
]
  .map((p) => navEntry(p.id).href)
  .filter((href) => !href.includes("#"));

/** The page in the member menus that `pathname` is on (the longest match). */
export function currentMemberHref(pathname: string): string | undefined {
  return NEW_MEMBER_HREFS.filter((href) => pathname === href || pathname.startsWith(`${href}/`)).sort(
    (a, b) => b.length - a.length,
  )[0];
}

/** The "Me" groups of the new member look, for this person. */
export function newMemberSections(viewer: NavViewer | undefined | null): NavSection[] {
  return [
    { label: "You", items: visiblePlacements([...NEW_MEMBER_NAV.me, ...NEW_MEMBER_NAV.involved], viewer, "new") },
    { label: "Church", items: visiblePlacements(NEW_MEMBER_NAV.church, viewer, "new") },
    { label: "Admin shortcuts", items: viewer ? visiblePlacements(NEW_MEMBER_NAV.shortcuts, viewer, "new") : [] },
  ].filter((section) => section.items.length > 0);
}

/** The member phone bar (signed in) and the public phone bar (signed out). */
export const MEMBER_BOTTOM = {
  member: {
    primary: [
      { id: "member.dashboard" },
      { id: "member.give", icon: HandCoins },
      { id: "member.profile" },
    ] as readonly Placement[],
    more: [
      { id: "member.prayer" },
      { id: "member.family" },
      { id: "member.announcements" },
      { id: "member.devotionals" },
    ] as readonly Placement[],
  },
  guest: {
    primary: [
      { id: "public.home" },
      { id: "public.give" },
      { id: "public.events" },
      { id: "public.sermons" },
    ] as readonly Placement[],
    more: [{ id: "member.announcements" }, { id: "member.devotionals" }] as readonly Placement[],
  },
};

/** A placement resolved against the registry: what a menu actually draws. */
export interface ResolvedNavItem {
  id: string;
  href: string;
  /** New look: the other pages this item stands for (its tabs), so it is current on any of them. */
  alsoCurrentOn?: string[];
  name: string;
  icon: NavIcon;
  feature?: AdminFeature;
  badge?: NavBadge;
  asLink?: boolean;
}

export function resolvePlacement(placement: Placement, look: UiLook): ResolvedNavItem {
  const entry = navEntry(placement.id);
  return {
    id: entry.id,
    href: entry.href,
    name: placement.label ?? entry.label[look],
    icon: placement.icon ?? entry.icon,
    feature: entry.feature,
    badge: entry.badge,
    asLink: entry.asLink,
  };
}

/**
 * Placements this person may see, resolved. Entries with no role rule (the
 * public and member pages) are always shown, signed in or not.
 */
export function visiblePlacements(
  placements: readonly Placement[],
  role: NavViewer | undefined | null,
  look: UiLook = "classic",
): ResolvedNavItem[] {
  return placements
    .filter((p) => {
      const entry = navEntry(p.id);
      if (!entry.feature && !entry.allow) return true;
      return canSeeEntry(entry, role);
    })
    .map((p) => resolvePlacement(p, look));
}

/** Every href a person can reach from the admin menus of a look (for the parity test). */
export function reachableAdminHrefs(look: UiLook, role: NavViewer | undefined | null): Set<string> {
  if (look === "classic") {
    const hrefs = new Set<string>();
    for (const group of CLASSIC_ADMIN_SIDEBAR) {
      for (const item of group.items) {
        if (canSeeEntry(navEntry(item.id), role)) {
          hrefs.add(navEntry(item.id).href);
          // A classic page that links to its own pages (Church content's cards):
          // the new look draws those as tabs (S6).
          for (const tab of ENTRIES.filter((e) => e.newParent === item.id && e.newOnly && canSeeEntry(e, role))) {
            hrefs.add(tab.href);
          }
        }
        for (const child of item.children ?? []) {
          if (canSeeEntry(navEntry(child.id), role)) hrefs.add(navEntry(child.id).href);
        }
      }
    }
    return hrefs;
  }
  // The new look: what its menus actually draw (sidebar, Home, Record giving,
  // the Settings page and the tabs of a page), not merely what exists.
  const hrefs = new Set<string>();
  for (const id of ["home", "record"]) if (canSeeEntry(navEntry(id), role)) hrefs.add(navEntry(id).href);
  const sections = [...newAdminSidebar(role), ...settingsSections(role)];
  for (const section of sections) {
    for (const item of section.items) {
      hrefs.add(item.href);
      const entry = navEntry(item.id);
      // A page made of tabs that is a page of its own too (Church content) is still there for old links.
      if (entry.tabs && !entry.newOnly) hrefs.add(entry.href);
      for (const tab of pageTabs(item.id, role)) hrefs.add(tab.href);
    }
  }
  return hrefs;
}

// ── The new look (S2) ────────────────────────────────────────────────────

/** Sections of the Settings page, in order: the registry's sections, then the person's own preferences. */
export const SETTINGS_HUB_SECTIONS = [...SETTINGS_SECTIONS, "My preferences"] as const;

export interface NavSection<Label extends string = string> {
  label: Label;
  items: ResolvedNavItem[];
}

function visibleNew(entry: NavEntry, viewer: NavViewer | undefined | null): boolean {
  return entry.shell === "admin" && existsInLook(entry, "new") && canSeeEntry(entry, viewer);
}

/**
 * The new admin sidebar's groups (US-A1, US-A5): daily work only, Home and
 * Record giving left to their own places, tabs of a page left out, and a
 * group with nothing for this person hidden.
 */
export function newAdminSidebar(viewer: NavViewer | undefined | null): NavSection<NewSidebarGroup>[] {
  return NEW_SIDEBAR_GROUPS.map((label) => ({
    label,
    items: ENTRIES.filter(
      (e) => e.area === "feature" && e.group?.new === label && !e.newParent && visibleNew(e, viewer),
    )
      .map((e) => resolveNew(e, viewer))
      .filter((item): item is ResolvedNavItem => item !== null),
  })).filter((section) => section.items.length > 0);
}

/** The visible tabs of a page made of tabs (S6), in order. */
function visibleTabs(parentId: string, viewer: NavViewer | undefined | null): NavEntry[] {
  return ENTRIES.filter((e) => e.newParent === parentId && visibleNew(e, viewer));
}

/**
 * A new-look menu item. A page made of tabs links to the first tab this
 * person may open and is current on all of them; with no tab left it is
 * hidden (null).
 */
function resolveNew(entry: NavEntry, viewer: NavViewer | undefined | null): ResolvedNavItem | null {
  const item = resolvePlacement({ id: entry.id }, "new");
  if (!entry.tabs) return item;
  const tabs = visibleTabs(entry.id, viewer);
  if (tabs.length === 0) return null;
  // One tab left: the item is simply that page, under its own name.
  if (tabs.length === 1) return resolvePlacement({ id: tabs[0].id }, "new");
  // A page of its own too (Church content's card page, for old links) counts as current.
  const hrefs = Array.from(new Set([...tabs.map((t) => t.href), ...(entry.newOnly ? [] : [entry.href])]));
  return { ...item, href: hrefs[0], alsoCurrentOn: hrefs.slice(1) };
}

/** Whether a menu item is the current page (its own link, or one of its tabs). */
export function isCurrentItem(item: ResolvedNavItem, current: string | undefined): boolean {
  return !!current && (current === item.href || !!item.alsoCurrentOn?.includes(current));
}

/** The Settings page's sections this person may use (US-B1, US-B3). "My preferences" is drawn by the page itself. */
export function settingsSections(viewer: NavViewer | undefined | null): NavSection<SettingsSection>[] {
  return SETTINGS_SECTIONS.map((label) => ({
    label,
    items: ENTRIES.filter(
      (e) => e.area === "settings" && !e.container && !e.newParent && e.group?.new === label && visibleNew(e, viewer),
    )
      .map((e) => resolveNew(e, viewer))
      .filter((item): item is ResolvedNavItem => item !== null),
  })).filter((section) => section.items.length > 0);
}

/** Whether this person has any setting at all; without one, Settings is hidden (US-B3). */
export function hasSettings(viewer: NavViewer | undefined | null): boolean {
  return settingsSections(viewer).length > 0;
}

const SETTINGS_HREFS = ENTRIES.filter((e) => e.area === "settings").map((e) => e.href);

/** A page drawn inside the Settings frame in the new look (old saved links included, US-B4). */
export function isSettingsPath(pathname: string): boolean {
  return SETTINGS_HREFS.some((href) => pathname === href || pathname.startsWith(`${href}/`));
}

/** The new admin phone bar (US-A7): four places, then More. */
export const NEW_ADMIN_BOTTOM: readonly Placement[] = [
  { id: "home" },
  { id: "record", label: "Record" },
  { id: "c2b", label: "M-Pesa" },
  { id: "members" },
];

export interface NavSearchResult extends ResolvedNavItem {
  /** Where the page lives, shown next to it: a sidebar group, "Settings › …", or "Members" for a tab. */
  where: string;
}

const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "");

function score(entry: NavEntry, query: string): number {
  const label = entry.label.new.toLowerCase();
  const q = query.trim().toLowerCase();
  const sq = squash(q);
  if (!sq) return 0;
  if (squash(label).startsWith(sq)) return 100;
  if (label.split(/[^a-z0-9]+/).some((word) => word.startsWith(q))) return 80;
  if (squash(label).includes(sq)) return 60;
  const words = [entry.label.classic, ...(entry.keywords ?? [])].map((w) => w.toLowerCase());
  if (words.some((w) => squash(w).startsWith(sq))) return 40;
  if (words.some((w) => squash(w).includes(sq))) return 20;
  return 0;
}

function whereOf(entry: NavEntry): string {
  if (entry.newParent) {
    const parent = navEntry(entry.newParent);
    return parent.area === "settings" ? `Settings › ${parent.label.new}` : parent.label.new;
  }
  if (entry.area === "settings") return entry.group?.new ? `Settings › ${entry.group.new}` : "Settings";
  return entry.group?.new ?? "Admin";
}

/**
 * "Go to a page…" (US-A3) and Settings search (US-B2): every page this person
 * may open in the new look, best match first. Only settings when `area` says so.
 */
export function searchNav(
  query: string,
  viewer: NavViewer | undefined | null,
  options: { area?: NavArea; limit?: number } = {},
): NavSearchResult[] {
  const { area, limit = 8 } = options;
  const seen = new Set<string>();
  // A settings page made only of tabs is found through its tabs.
  return ENTRIES.filter(
    (e) => !e.container && !(e.tabs && e.newOnly) && visibleNew(e, viewer) && (area === undefined || e.area === area),
  )
    .map((entry, order) => ({ entry, order, points: score(entry, query) }))
    .filter((hit) => hit.points > 0)
    .sort((a, b) => b.points - a.points || a.order - b.order)
    .filter(({ entry }) => {
      // "Members" and its "All" tab are the same page: show it once.
      if (seen.has(entry.href)) return false;
      seen.add(entry.href);
      return true;
    })
    .slice(0, limit)
    .map(({ entry }) => ({ ...resolvePlacement({ id: entry.id }, "new"), where: whereOf(entry) }));
}

/** The tabs drawn above a page in the new look (Members: All · Duplicates · Merge history). None when only one is left. */
export function pageTabs(parentId: string, viewer: NavViewer | undefined | null): ResolvedNavItem[] {
  const tabs = ENTRIES.filter((e) => e.newParent === parentId && visibleNew(e, viewer)).map((e) =>
    resolvePlacement({ id: e.id }, "new"),
  );
  return tabs.length > 1 ? tabs : [];
}

/** The page whose tabs belong over this path, if any (e.g. "/admin/members/merge" → "members"). */
export function tabParentFor(pathname: string): string | undefined {
  return ENTRIES.find((e) => e.newParent && e.href === pathname)?.newParent;
}
