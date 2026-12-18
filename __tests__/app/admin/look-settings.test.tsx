/**
 * UI revamp S3: "Look for everyone" (US-C5, US-C6).
 */

import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MockedProvider, type MockedResponse } from "@apollo/client/testing/react";

import { GET_UI_LOOK, GET_UI_ROLLOUT, UPDATE_UI_ROLLOUT } from "@/lib/ui-look/graphql";

vi.mock("@/components/layouts/admin-layout", () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/auth/admin-protected-route", () => ({
  AdminProtectedRoute: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
const role = { isAdmin: true, loading: false };
vi.mock("@/lib/hooks/use-user-role", () => ({ useUserRole: () => role }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import LookSettingsPage from "@/app/(dashboard)/admin/settings/look/page";

const rollout = (over: Record<string, unknown> = {}) => ({
  __typename: "UiRolloutState",
  defaultLook: "CLASSIC",
  allowChoice: true,
  showBanner: true,
  counts: { __typename: "UiLookCounts", onNew: 4, onClassic: 2, following: 30, switchedBack30d: 1 },
  recentReasons: [
    { __typename: "UiReasonCount", reason: "cant_find", count: 3 },
    { __typename: "UiReasonCount", reason: "slower", count: 0 },
  ],
  recentComments: ["Where is Groups?"],
  ...over,
});

const load: MockedResponse = { request: { query: GET_UI_ROLLOUT }, result: { data: { uiRollout: rollout() } } };
const lookAfter: MockedResponse = {
  request: { query: GET_UI_LOOK },
  result: { data: { uiLook: { __typename: "UiLookState", look: "CLASSIC", chosen: null, canChoose: false, showBanner: false } } },
};

function renderPage(mocks: MockedResponse[]) {
  return render(
    <MockedProvider mocks={mocks}>
      <LookSettingsPage />
    </MockedProvider>,
  );
}

beforeEach(() => {
  role.isAdmin = true;
});

describe("Look for everyone", () => {
  it("shows the counts and the reasons, without names (US-C6)", async () => {
    renderPage([load]);
    expect(await screen.findByRole("heading", { level: 1, name: "Look for everyone" })).toBeInTheDocument();
    expect(screen.getByText("Chose the new look").nextSibling).toHaveTextContent("4");
    expect(screen.getByText("Follow the default").nextSibling).toHaveTextContent("30");
    expect(screen.getByText("I couldn't find a page")).toBeInTheDocument();
    // A reason nobody gave is not listed.
    expect(screen.queryByText("It is slower for my work")).toBeNull();
    expect(screen.getByText("Where is Groups?")).toBeInTheDocument();
  });

  it("asks before stopping people choosing, then saves (US-C5)", async () => {
    renderPage([
      load,
      {
        request: { query: UPDATE_UI_ROLLOUT, variables: { input: { allowChoice: false } } },
        result: { data: { updateUiRollout: rollout({ allowChoice: false }) } },
      },
      lookAfter,
    ]);
    await userEvent.click(await screen.findByRole("switch", { name: "Let people choose their look" }));
    const ask = await screen.findByRole("alertdialog");
    expect(ask).toHaveTextContent("Stop people choosing their look?");
    await userEvent.click(within(ask).getByRole("button", { name: "Stop choosing" }));
    await waitFor(() => expect(screen.getByRole("switch", { name: "Let people choose their look" })).not.toBeChecked());
  });

  it("cancelling keeps choosing on and sends nothing", async () => {
    renderPage([load]);
    await userEvent.click(await screen.findByRole("switch", { name: "Let people choose their look" }));
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("switch", { name: "Let people choose their look" })).toBeChecked();
  });

  it("making New the default names how many people it moves", async () => {
    renderPage([
      load,
      {
        request: { query: UPDATE_UI_ROLLOUT, variables: { input: { defaultLook: "NEW" } } },
        result: { data: { updateUiRollout: rollout({ defaultLook: "NEW" }) } },
      },
      lookAfter,
    ]);
    await userEvent.click(await screen.findByRole("radio", { name: "New" }));
    const ask = await screen.findByRole("alertdialog");
    expect(ask).toHaveTextContent("30 now");
    await userEvent.click(within(ask).getByRole("button", { name: "Use the new look" }));
    await waitFor(() => expect(screen.getByRole("radio", { name: "New" })).toBeChecked());
  });

  it("is closed to anyone but an admin", () => {
    role.isAdmin = false;
    renderPage([]);
    expect(screen.getByText("Only admins set the look for everyone")).toBeInTheDocument();
  });
});
