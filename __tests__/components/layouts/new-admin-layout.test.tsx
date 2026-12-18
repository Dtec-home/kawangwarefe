/**
 * UI revamp S2: the new admin look (US-A1–A7, US-B3, US-B4).
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { canAccessFeatureFor } from "@/lib/navigation/role-access";
import type { UserRoleInfo } from "@/lib/hooks/use-user-role";
import { ROLE_FIXTURES } from "../../navigation/role-fixtures";

const push = vi.fn();
let pathname = "/admin";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => pathname,
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

let badges = { unmatchedC2b: 3, voidRequests: 0, reportsToReview: 0 };
vi.mock("@apollo/client/react", () => ({
  useQuery: (_doc: unknown, options?: { skip?: boolean }) =>
    options?.skip ? { data: undefined } : { data: { navBadges: badges, me: { id: "1", avatarUrl: null } } },
  useMutation: () => [vi.fn(), { loading: false }],
}));

vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({ user: { fullName: "Grace Atieno", phoneNumber: "0712 ••• 678" }, logout: vi.fn() }),
}));

let role: UserRoleInfo = ROLE_FIXTURES.treasurer;
vi.mock("@/lib/hooks/use-user-role", () => ({
  useUserRole: () => ({
    ...role,
    loading: false,
    canAccessAdmin: true,
    canAccessFeature: (feature: Parameters<typeof canAccessFeatureFor>[1]) => canAccessFeatureFor(role, feature),
  }),
}));

let look: "classic" | "new" = "new";
const chooseLook = vi.fn();
vi.mock("@/lib/ui-look/ui-look-provider", () => ({
  useUiLook: () => ({ look, canChoose: true, chooseLook, showBanner: false }),
  ByLook: ({ classic, new: n }: { classic: React.ReactNode; new: React.ReactNode }) => <>{look === "new" ? n : classic}</>,
}));

vi.mock("next-themes", () => ({ useTheme: () => ({ theme: "light", setTheme: vi.fn() }) }));

vi.mock("@/lib/hooks/use-pending-void-request-count", () => ({ usePendingVoidRequestCount: () => 0 }));

import { AdminLayout } from "@/components/layouts/admin-layout";

beforeEach(() => {
  push.mockClear();
  pathname = "/admin";
  role = ROLE_FIXTURES.treasurer;
  look = "new";
  badges = { unmatchedC2b: 3, voidRequests: 0, reportsToReview: 0 };
});

const sidebar = () => screen.getByRole("complementary", { name: "Admin menu" });

describe("new admin layout", () => {
  it("is drawn only in the new look", () => {
    look = "classic";
    const { container, unmount } = render(<AdminLayout>page</AdminLayout>);
    expect(container.querySelector('[data-admin-shell="new"]')).toBeNull();
    unmount();
    look = "new";
    const again = render(<AdminLayout>page</AdminLayout>);
    expect(again.container.querySelector('[data-admin-shell="new"]')).not.toBeNull();
  });

  it("puts Record giving first, then the four groups (US-A1, US-A2)", () => {
    render(<AdminLayout>page</AdminLayout>);
    const links = within(sidebar()).getAllByRole("link");
    // The church name links Home; Record giving is the first action.
    expect(links[1]).toHaveAccessibleName("Record giving");
    const headings = within(screen.getByRole("navigation", { name: "Admin pages" })).getAllByRole("heading");
    expect(headings.map((h) => h.textContent)).toEqual(["Giving", "Money", "Fundraising", "Communicate"]);
    expect(within(sidebar()).queryByRole("link", { name: "Statement settings" })).toBeNull();
    expect(within(sidebar()).queryByRole("link", { name: "Catch-up windows" })).toBeNull();
  });

  it("marks the current page and shows the unmatched badge (US-A4)", () => {
    pathname = "/admin/c2b-transactions";
    render(<AdminLayout>page</AdminLayout>);
    const inbox = within(sidebar()).getByRole("link", { name: /M-Pesa inbox/ });
    expect(inbox).toHaveAttribute("aria-current", "page");
    expect(inbox).toHaveTextContent("3");
    expect(inbox).toHaveAccessibleName(/3 payments to match/);
  });

  it("hides Settings from a role with no setting (US-B3)", () => {
    role = ROLE_FIXTURES.clerk;
    render(<AdminLayout>page</AdminLayout>);
    expect(within(sidebar()).queryByRole("link", { name: "Settings" })).toBeNull();
    role = ROLE_FIXTURES.treasurer;
  });

  it("draws settings pages, old links included, inside the Settings frame (US-B4)", () => {
    pathname = "/admin/statement-settings";
    render(<AdminLayout>statement page</AdminLayout>);
    const frame = screen.getByRole("navigation", { name: "Settings" });
    expect(within(frame).getByRole("link", { name: "Back to the app" })).toHaveAttribute("href", "/admin");
    expect(within(frame).getByRole("link", { name: "Cash statement layout" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("statement page")).toBeInTheDocument();
  });

  it("shows Members tabs to someone who may merge", () => {
    role = ROLE_FIXTURES.admin;
    pathname = "/admin/members/merge";
    render(<AdminLayout>merge page</AdminLayout>);
    const tabs = screen.getByRole("navigation", { name: "Members pages" });
    expect(within(tabs).getByRole("link", { name: "Duplicates" })).toHaveAttribute("aria-current", "page");
  });

  it("phone bar: Home, Record, M-Pesa, Members and More, with the same groups in More (US-A7)", async () => {
    render(<AdminLayout>page</AdminLayout>);
    const bar = screen.getByRole("navigation", { name: "Main" });
    expect(within(bar).getAllByRole("link").map((l) => l.textContent?.replace(/\d+.*/, ""))).toEqual([
      "Home",
      "Record",
      "M-Pesa",
      "Members",
    ]);
    await userEvent.click(within(bar).getByRole("button", { name: "More" }));
    const sheet = await screen.findByRole("dialog", { name: "More" });
    expect(within(sheet).getAllByRole("heading", { level: 2 }).map((h) => h.textContent).filter((t) => t !== "More")).toEqual([
      "Giving",
      "Money",
      "Fundraising",
      "Communicate",
    ]);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "More" })).toBeNull();
  });

  it("Ctrl K opens Go to a page; typing and Enter opens the first match (US-A3)", async () => {
    render(<AdminLayout>page</AdminLayout>);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const box = await screen.findByRole("combobox", { name: "Go to a page" });
    await userEvent.type(box, "mpesa");
    const options = screen.getAllByRole("option");
    expect(options[0]).toHaveTextContent("M-Pesa inbox");
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Enter}");
    expect(push).toHaveBeenCalledWith("/admin/c2b-transactions");
  });

  it("arrow keys move through results and wrap", async () => {
    render(<AdminLayout>page</AdminLayout>);
    await userEvent.click(within(sidebar()).getByRole("button", { name: /Go to a page/ }));
    const box = await screen.findByRole("combobox", { name: "Go to a page" });
    await userEvent.type(box, "report");
    const count = screen.getAllByRole("option").length;
    expect(count).toBeGreaterThan(1);
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getAllByRole("option")[1]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(screen.getAllByRole("option")[count - 1]).toHaveAttribute("aria-selected", "true");
  });

  it("says so when nothing matches", async () => {
    render(<AdminLayout>page</AdminLayout>);
    fireEvent.keyDown(window, { key: "k", metaKey: true });
    await userEvent.type(await screen.findByRole("combobox", { name: "Go to a page" }), "zzzz");
    expect(screen.getByRole("status")).toHaveTextContent("No page matches");
  });

  it("the account menu offers profile, look, theme, member view and sign out (US-A6)", async () => {
    render(<AdminLayout>page</AdminLayout>);
    await userEvent.click(screen.getByRole("button", { name: "Account menu for Grace Atieno" }));
    const menu = await screen.findByRole("menu");
    for (const item of ["My profile", "Member view", "About", "Sign out"]) {
      expect(within(menu).getByRole("menuitem", { name: item })).toBeInTheDocument();
    }
    await userEvent.click(within(menu).getByRole("menuitemradio", { name: "Classic" }));
    expect(chooseLook).toHaveBeenCalledWith("classic");
  });
});
