/**
 * UI revamp S4: the new member look (US-D1 to US-D5) and church pages in the
 * member frame (US-D4).
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import type { UserRoleInfo } from "@/lib/hooks/use-user-role";
import { navEntry, NEW_MEMBER_NAV, resolvePlacement } from "@/lib/navigation/registry";
import { ROLE_FIXTURES } from "../../navigation/role-fixtures";

const push = vi.fn();
let pathname = "/dashboard";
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

vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt, src }: { alt: string; src: string }) => <img alt={alt} src={src} />,
}));

let churchName: string | null = "SDA Church Kawangware";
vi.mock("@apollo/client/react", () => ({
  useQuery: () => ({ data: churchName ? { churchProfile: { displayName: churchName } } : undefined }),
  useMutation: () => [vi.fn(), { loading: false }],
}));

let signedIn = true;
const logout = vi.fn();
vi.mock("@/lib/auth/auth-context", () => ({
  useAuth: () => ({
    isAuthenticated: signedIn,
    user: { fullName: "Peter Kamau", phoneNumber: "0712 ••• 678" },
    logout,
  }),
}));

let role: UserRoleInfo = ROLE_FIXTURES.member;
vi.mock("@/lib/hooks/use-user-role", () => ({ useUserRole: () => ({ ...role, loading: false }) }));

let look: "classic" | "new" = "new";
const chooseLook = vi.fn();
vi.mock("@/lib/ui-look/ui-look-provider", () => ({
  useUiLook: () => ({ look, canChoose: true, chooseLook, showBanner: false, snoozeBanner: vi.fn() }),
}));

vi.mock("next-themes", () => ({ useTheme: () => ({ theme: "light", setTheme: vi.fn() }) }));

import { MemberLayout } from "@/components/layouts/member-layout";
import { SignedInMemberFrame } from "@/components/layouts/new-member/member-frame";
import { Navigation } from "@/components/landing/navigation";

beforeEach(() => {
  push.mockClear();
  pathname = "/dashboard";
  role = ROLE_FIXTURES.member;
  look = "new";
  signedIn = true;
  churchName = "SDA Church Kawangware";
});

const bar = () => screen.getByRole("navigation", { name: "Main" });

describe("new member layout", () => {
  it("is drawn only in the new look", () => {
    look = "classic";
    const classic = render(<MemberLayout>page</MemberLayout>);
    expect(classic.container.querySelector('[data-member-shell="new"]')).toBeNull();
    classic.unmount();
    look = "new";
    const fresh = render(<MemberLayout>page</MemberLayout>);
    expect(fresh.container.querySelector('[data-member-shell="new"]')).not.toBeNull();
  });

  it("has Home, History, Give in the middle, Pledges and Me on the phone bar (US-D1)", () => {
    render(<MemberLayout>page</MemberLayout>);
    const items = within(bar()).getAllByRole("listitem").map((li) => li.textContent?.trim());
    expect(items).toEqual(["Home", "History", "Give", "Pledges", "Me"]);
    expect(within(bar()).getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
  });

  it("gives Give, Pledges and Prayer request different icons (US-D5)", () => {
    const icon = (id: string, placements: readonly { id: string; icon?: unknown }[]) =>
      placements.find((p) => p.id === id)?.icon ?? navEntry(id).icon;
    const give = icon("member.give", NEW_MEMBER_NAV.main);
    const pledges = icon("member.pledges", NEW_MEMBER_NAV.main);
    const prayer = icon("member.prayer", NEW_MEMBER_NAV.involved);
    expect(new Set([give, pledges, prayer]).size).toBe(3);
    expect(resolvePlacement(NEW_MEMBER_NAV.involved[1], "new").name).toBe("Prayer request");
  });

  it("puts the rest under Me, with help, the look and sign out (US-D2)", async () => {
    render(<MemberLayout>page</MemberLayout>);
    await userEvent.click(within(bar()).getByRole("button", { name: "Me" }));
    const sheet = await screen.findByRole("dialog", { name: /Me/ });
    for (const name of [
      "My profile",
      "Family",
      "Notifications",
      "Phone numbers",
      "Raise funds",
      "Prayer request",
      "Campaigns",
      "Announcements",
      "Events",
      "Sermons",
      "Help",
    ]) {
      expect(within(sheet).getByRole("link", { name })).toBeInTheDocument();
    }
    expect(within(sheet).getByRole("radio", { name: "Classic" })).toBeInTheDocument();
    expect(within(sheet).getByRole("radio", { name: "Dark" })).toBeInTheDocument();
    expect(within(sheet).getByRole("button", { name: "Sign out" })).toBeInTheDocument();
    // A plain member has no admin shortcuts.
    expect(within(sheet).queryByRole("link", { name: "Admin panel" })).toBeNull();
  });

  it("choosing Classic in Me goes through the look switch", async () => {
    render(<MemberLayout>page</MemberLayout>);
    await userEvent.click(within(bar()).getByRole("button", { name: "Me" }));
    await userEvent.click(await screen.findByRole("radio", { name: "Classic" }));
    expect(chooseLook).toHaveBeenCalledWith("classic");
  });

  it("shows admin shortcuts to a treasurer", async () => {
    role = ROLE_FIXTURES.treasurer;
    render(<MemberLayout>page</MemberLayout>);
    const menu = screen.getByRole("complementary", { name: "Member menu" });
    expect(within(menu).getByRole("link", { name: "Admin panel" })).toBeInTheDocument();
    expect(within(menu).getByRole("link", { name: "Record giving" })).toBeInTheDocument();
  });

  it("has Help in the header and the church's name (US-D3)", () => {
    render(<MemberLayout>page</MemberLayout>);
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("button", { name: "Help" })).toBeInTheDocument();
    expect(within(header).getByText("SDA Church Kawangware")).toBeInTheDocument();
  });

  it("falls back to the usual name when the church profile is not there", () => {
    churchName = null;
    render(<MemberLayout>page</MemberLayout>);
    expect(within(screen.getByRole("banner")).getByText("SDA Kawangware")).toBeInTheDocument();
  });

  it("marks Me when the page is one of its own", () => {
    pathname = "/profile/family";
    render(<MemberLayout>page</MemberLayout>);
    expect(within(bar()).getByRole("button", { name: "Me" })).toHaveClass("text-primary");
    const menu = screen.getByRole("complementary", { name: "Member menu" });
    expect(within(menu).getByRole("link", { name: "Family" })).toHaveAttribute("aria-current", "page");
  });
});

describe("church pages in the member frame (US-D4)", () => {
  const page = (
    <SignedInMemberFrame>
      <Navigation />
      <h1>Events</h1>
    </SignedInMemberFrame>
  );

  it("draws /events inside the member frame for a signed-in member on the new look", () => {
    pathname = "/events";
    const { container } = render(page);
    expect(container.querySelector('[data-member-shell="new"]')).not.toBeNull();
    // The public site's own navigation steps aside.
    expect(screen.queryByRole("link", { name: /Member Login|Dashboard/ })).toBeNull();
  });

  it("keeps the public frame when signed out, on classic, or on another page", () => {
    for (const [isIn, lk, path] of [
      [false, "new", "/events"],
      [true, "classic", "/events"],
      [true, "new", "/contribute"],
    ] as const) {
      signedIn = isIn;
      look = lk;
      pathname = path;
      const { container, unmount } = render(page);
      expect(container.querySelector('[data-member-shell="new"]')).toBeNull();
      unmount();
    }
  });
});
