/** ADR-0023 §7: a campaign's Posting card — status from the server's rule, locks, one switch per flip. */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MockedProvider, type MockedResponse } from "@apollo/client/testing/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { toast, role } = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
  role: { isAdmin: true },
}));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/lib/hooks/use-user-role", () => ({ useUserRole: () => ({ isAdmin: role.isAdmin, loading: false }) }));

import { CampaignPostingCard, statusText } from "@/components/whatsapp-posts/campaign-posting-card";
import { GET_CAMPAIGN_POSTING_STATE, SET_CAMPAIGN_POSTING_SWITCH } from "@/lib/graphql/whatsapp-posting";
import { decision, postingState } from "../../lib/whatsapp-posts/fixtures";

const load = (s = postingState()): MockedResponse => ({
  request: { query: GET_CAMPAIGN_POSTING_STATE, variables: { campaignId: "9" } },
  result: { data: { campaignPostingState: s } },
});

const row = (key: string) => screen.getByTestId(`posting-${key}`);

afterEach(() => {
  vi.clearAllMocks();
  role.isAdmin = true;
});

describe("statusText", () => {
  const totals = { key: "totals" as const, switch: "TOTALS" as const, label: "Daily totals", onText: "On" };
  const tagging = { key: "tagging" as const, switch: "TAGGING" as const, label: "Tag", onText: "On — each new giver is tagged once" };

  it("gives the reason when off", () => {
    expect(statusText(totals, decision({ on: false, reason: "Daily totals are off for this campaign" })))
      .toBe("Daily totals are off for this campaign");
  });

  it("gives the next post in Nairobi time for a scheduled post", () => {
    expect(statusText(totals, decision({ nextPostAt: "2026-12-04T18:00:00Z" }))).toMatch(/^On — next post .*21:00/);
  });

  it("gives the row's own words for a switch with no schedule", () => {
    expect(statusText(tagging, decision({ nextPostAt: "2026-12-04T18:00:00Z" }))).toBe("On — each new giver is tagged once");
  });
});

describe("CampaignPostingCard", () => {
  it("locks a switch that is off here and off for the church, but lets one on here be switched off", async () => {
    render(
      <MockedProvider mocks={[load(postingState({
        list: decision({ on: false, churchOn: false, campaignOn: true, reason: "The long list is off for the whole church" }),
        tagging: decision({ on: false, churchOn: false, campaignOn: false, reason: "Tagging is off for the whole church" }),
      }))]}>
        <CampaignPostingCard campaignId="9" />
      </MockedProvider>,
    );
    const tag = await within(await screen.findByTestId("posting-tagging")).findByRole("switch");
    expect(tag).toBeDisabled();
    expect(tag).toHaveAttribute("title", "Tagging is off for the whole church");
    expect(within(row("list")).getByRole("switch")).toBeEnabled();
    expect(within(row("list")).getByTestId("posting-list-status")).toHaveTextContent("The long list is off for the whole church");
  });

  it("sends one switch, locks the card while it saves and shows the new status", async () => {
    const after = postingState({ totals: decision({ on: false, campaignOn: false, reason: "Daily totals are off for this campaign" }) });
    render(
      <MockedProvider mocks={[load(), {
        request: { query: SET_CAMPAIGN_POSTING_SWITCH, variables: { campaignId: "9", switch: "TOTALS", on: false } },
        result: { data: { setCampaignPostingSwitch: {
          __typename: "CampaignPostingSwitchResult", success: true, message: "Saved.",
          campaign: { __typename: "CampaignType", id: "9", dailyTotalEnabled: false, giftTriggerEnabled: true,
            listPostingEnabled: true, whatsappMentionsEnabled: true },
          state: after,
        } } },
        delay: 50,
      }]}>
        <CampaignPostingCard campaignId="9" />
      </MockedProvider>,
    );
    fireEvent.click(await screen.findByRole("switch", { name: "Daily totals" }));
    expect(screen.getByRole("switch", { name: "Long list" })).toBeDisabled();
    await waitFor(() => expect(screen.getByTestId("posting-totals-status")).toHaveTextContent("Daily totals are off for this campaign"));
    expect(screen.getByRole("switch", { name: "Daily totals" })).toHaveAttribute("aria-checked", "false");
    expect(screen.getByRole("switch", { name: "Long list" })).toBeEnabled();
  });

  it("keeps the old state and says why when refused", async () => {
    render(
      <MockedProvider mocks={[load(), {
        request: { query: SET_CAMPAIGN_POSTING_SWITCH, variables: { campaignId: "9", switch: "TOTALS", on: false } },
        result: { data: { setCampaignPostingSwitch: { __typename: "CampaignPostingSwitchResult", success: false,
          message: "Only staff or this department's admins can change this campaign.", campaign: null, state: null } } },
      }]}>
        <CampaignPostingCard campaignId="9" />
      </MockedProvider>,
    );
    fireEvent.click(await screen.findByRole("switch", { name: "Daily totals" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Only staff or this department's admins can change this campaign."));
    expect(screen.getByRole("switch", { name: "Daily totals" })).toHaveAttribute("aria-checked", "true");
  });

  it("tells a department admin who sets the church switches, without a link", async () => {
    role.isAdmin = false;
    render(<MockedProvider mocks={[load()]}><CampaignPostingCard campaignId="9" /></MockedProvider>);
    const card = await screen.findByTestId("campaign-posting");
    expect(card).toHaveTextContent("A church admin sets the church switches");
    expect(within(card).queryByRole("link")).toBeNull();
  });

  it("says when the state cannot be loaded", async () => {
    render(
      <MockedProvider mocks={[{ request: { query: GET_CAMPAIGN_POSTING_STATE, variables: { campaignId: "9" } },
        error: new Error("Network down") }]}>
        <CampaignPostingCard campaignId="9" />
      </MockedProvider>,
    );
    expect(await screen.findByText(/Could not load this campaign's WhatsApp posting: Network down/)).toBeInTheDocument();
  });
});
