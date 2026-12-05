/**
 * Web binding for `whatsapp-posts/whatsapp_posting.feature` (ADR-0023, WHATSAPP_POSTS_FIX S5).
 *
 * Renders the real Posting cards against MockedProvider with the production
 * documents from lib/graphql/whatsapp-posting.ts; the fake server records
 * every input, so a scenario can check that one flip sent one field.
 */

import { defineFeature, loadFeature } from "jest-cucumber";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MockedProvider, type MockedResponse } from "@apollo/client/testing/react";
import { afterEach, expect, vi } from "vitest";
import React from "react";

const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/lib/hooks/use-user-role", () => ({ useUserRole: () => ({ isAdmin: true, loading: false }) }));

import { CampaignPostingCard } from "@/components/whatsapp-posts/campaign-posting-card";
import { ChurchPostingCard } from "@/components/whatsapp-posts/church-posting-card";
import {
  GET_CAMPAIGN_POSTING_STATE,
  GET_WHATSAPP_POSTING_SETTINGS,
  SET_CAMPAIGN_POSTING_SWITCH,
  UPDATE_WHATSAPP_POSTING_SETTINGS,
  type CampaignPostingState,
  type SetCampaignPostingSwitchVars,
  type WhatsAppPostingSettingsInput,
} from "@/lib/graphql/whatsapp-posting";

import { decision, postingSettings, postingState } from "../../lib/whatsapp-posts/fixtures";

const feature = loadFeature("./whatsapp_posting.feature", { loadRelativePath: true });

afterEach(() => {
  toast.success.mockReset();
  toast.error.mockReset();
});

const any = () => true;
const REFUSED = "Admin access required: only admins change the church WhatsApp settings.";

interface Sent {
  church: WhatsAppPostingSettingsInput[];
  campaign: SetCampaignPostingSwitchVars[];
}
const newSent = (): Sent => ({ church: [], campaign: [] });

function renderChurch(sent: Sent, { refuse = false } = {}) {
  let current = postingSettings();
  const mocks: MockedResponse[] = [
    { request: { query: GET_WHATSAPP_POSTING_SETTINGS }, result: () => ({ data: { whatsappPostingSettings: current } }), maxUsageCount: 5 },
    {
      request: { query: UPDATE_WHATSAPP_POSTING_SETTINGS, variables: any },
      result: (vars: { input: WhatsAppPostingSettingsInput }) => {
        sent.church.push(vars.input);
        if (refuse) {
          return { data: { updateWhatsappPostingSettings: { __typename: "WhatsAppPostingSettingsResult", success: false, message: REFUSED, settings: null } } };
        }
        current = postingSettings({ ...current, ...vars.input });
        return { data: { updateWhatsappPostingSettings: { __typename: "WhatsAppPostingSettingsResult", success: true, message: "Saved.", settings: current } } };
      },
      maxUsageCount: 5,
    },
  ];
  render(<MockedProvider mocks={mocks}><ChurchPostingCard /></MockedProvider>);
}

const FIELD: Record<string, keyof CampaignPostingState> = {
  TOTALS: "totals", GIFT_TRIGGER: "giftTrigger", LIST: "list", TAGGING: "tagging",
};
const OFF_REASON: Record<string, string> = {
  TOTALS: "Daily totals are off for this campaign",
  GIFT_TRIGGER: "Posting after a gift is off for this campaign",
  LIST: "The long list is off for this campaign",
  TAGGING: "Tagging is off for this campaign",
};

function renderCampaign(sent: Sent, initial: CampaignPostingState) {
  let current = initial;
  const mocks: MockedResponse[] = [
    {
      request: { query: GET_CAMPAIGN_POSTING_STATE, variables: { campaignId: "9" } },
      result: () => ({ data: { campaignPostingState: current } }),
      maxUsageCount: 5,
    },
    {
      request: { query: SET_CAMPAIGN_POSTING_SWITCH, variables: any },
      result: (vars: SetCampaignPostingSwitchVars) => {
        sent.campaign.push(vars);
        const key = FIELD[vars.switch];
        current = {
          ...current,
          [key]: decision({ on: vars.on, campaignOn: vars.on, reason: vars.on ? "" : OFF_REASON[vars.switch],
            nextPostAt: null }),
        } as CampaignPostingState;
        return {
          data: {
            setCampaignPostingSwitch: {
              __typename: "CampaignPostingSwitchResult", success: true, message: "Saved.",
              campaign: { __typename: "CampaignType", id: "9", dailyTotalEnabled: current.totals.campaignOn,
                giftTriggerEnabled: current.giftTrigger.campaignOn, listPostingEnabled: current.list.campaignOn,
                whatsappMentionsEnabled: current.tagging.campaignOn },
              state: current,
            },
          },
        };
      },
      maxUsageCount: 5,
    },
  ];
  render(<MockedProvider mocks={mocks}><CampaignPostingCard campaignId="9" /></MockedProvider>);
}

const sw = (label: string) => screen.getByRole("switch", { name: label });
const row = (label: string) => {
  const key = { "Daily totals": "totals", "Post the totals when a gift arrives": "giftTrigger", "Long list": "list",
    "Tag givers in the shout-out": "tagging" }[label]!;
  return screen.getByTestId(`posting-${key}-status`);
};

const ALL_ON = postingState({
  giftTrigger: decision(),
  list: decision({ nextPostAt: "2026-12-04T21:05:00+03:00" }),
  tagging: decision(),
});

defineFeature(feature, (test) => {
  test("The admin turns on posting after a gift and only that switch changes (US-4)", ({ given, when, then, and }) => {
    const sent = newSent();
    given("the admin is on the WhatsApp posts page", async () => {
      renderChurch(sent);
      await screen.findByTestId("church-posting");
    });
    when(/^the admin switches on "(.+)"$/, (label: string) => {
      fireEvent.click(sw(label));
    });
    then(/^the church saves only "(.+)" as on$/, async (field: string) => {
      await waitFor(() => expect(sent.church).toEqual([{ [field]: true }]));
    });
    and(/^"(.+)" is on and "(.+)" is still off$/, async (on: string, off: string) => {
      await waitFor(() => expect(sw(on)).toHaveAttribute("aria-checked", "true"));
      expect(sw(off)).toHaveAttribute("aria-checked", "false");
    });
  });

  test("A refused change puts the switch back and says why (US-4)", ({ given, when, then, and }) => {
    const sent = newSent();
    given("the admin is on the WhatsApp posts page and the server refuses changes", async () => {
      renderChurch(sent, { refuse: true });
      await screen.findByTestId("church-posting");
    });
    when(/^the admin switches on "(.+)"$/, (label: string) => {
      fireEvent.click(sw(label));
    });
    then(/^the admin is told "(.+)"$/, async (message: string) => {
      await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    });
    and(/^"(.+)" is off$/, async (label: string) => {
      await waitFor(() => expect(sw(label)).toBeEnabled());
      expect(sw(label)).toHaveAttribute("aria-checked", "false");
    });
  });

  test("The wait after a gift saves when the box is left (US-4)", ({ given, when, then }) => {
    const sent = newSent();
    given("the admin is on the WhatsApp posts page", async () => {
      renderChurch(sent);
      await screen.findByTestId("church-posting");
    });
    when(/^the admin sets "(.+)" to "(.+)" and leaves the box$/, (label: string, value: string) => {
      const box = screen.getByLabelText(label);
      fireEvent.change(box, { target: { value } });
      fireEvent.blur(box);
    });
    then(/^the church saves only "(.+)" as (\d+)$/, async (field: string, value: string) => {
      await waitFor(() => expect(sent.church).toEqual([{ [field]: Number(value) }]));
    });
  });

  test("A campaign shows what each post will do and why (US-7)", ({ given, then, and }) => {
    const sent = newSent();
    given(/^the campaign "(.+)" with the church long list off$/, async () => {
      renderCampaign(sent, postingState({ list: decision({ on: false, churchOn: false, campaignOn: false,
        reason: "The long list is off for the whole church" }) }));
      await screen.findByTestId("campaign-posting");
    });
    then(/^"(.+)" says "(.+)"$/, (label: string, text: string) => {
      expect(row(label)).toHaveTextContent(text);
    });
    and(/^"(.+)" says "(.+)"$/, (label: string, text: string) => {
      expect(row(label)).toHaveTextContent(text);
    });
    and(/^the "(.+)" switch cannot be turned on$/, (label: string) => {
      expect(sw(label)).toBeDisabled();
    });
  });

  test("A campaign switch saves at once and shows the new status (US-5)", ({ given, when, then, and }) => {
    const sent = newSent();
    given(/^the campaign "(.+)" with every church switch on$/, async () => {
      renderCampaign(sent, ALL_ON);
      await screen.findByTestId("campaign-posting");
    });
    when(/^the admin switches off "(.+)" for the campaign$/, (label: string) => {
      fireEvent.click(sw(label));
    });
    then(/^the campaign saves only the "(.+)" switch as off$/, async (name: string) => {
      await waitFor(() => expect(sent.campaign).toEqual([{ campaignId: "9", switch: name, on: false }]));
    });
    and(/^"(.+)" says "(.+)"$/, async (label: string, text: string) => {
      await waitFor(() => expect(row(label)).toHaveTextContent(text));
    });
    and(/^"(.+)" says "(.+)"$/, (label: string, text: string) => {
      expect(row(label)).toHaveTextContent(text);
    });
  });

  test("A paused church shows a banner on the campaign (US-7)", ({ given, then }) => {
    const sent = newSent();
    given(/^the campaign "(.+)" while posting is paused$/, async () => {
      renderCampaign(sent, postingState({ paused: true }));
      await screen.findByTestId("campaign-posting");
    });
    then(/^the campaign shows "(.+)"$/, (text: string) => {
      expect(within(screen.getByTestId("posting-paused")).getByText(new RegExp(text))).toBeInTheDocument();
    });
  });
});
