/**
 * WhatsApp posting switches (ADR-0023; WHATSAPP_POSTS_FIX/02_CONTRACTS.md §6).
 *
 * Every group post is switched here, for the church and for each campaign;
 * nothing is set in the server's environment any more. Each change sends one
 * field, so flipping one switch never touches another.
 */

import { gql } from "@apollo/client";

export interface WhatsAppPostingSettings {
  postingPaused: boolean;
  totalsEnabled: boolean;
  giftTriggerEnabled: boolean;
  listEnabled: boolean;
  taggingEnabled: boolean;
  giftWaitSeconds: number;
  maxMentionsPerPost: number;
  maxMentionsCeiling: number;
}

export type ChurchSwitch = "postingPaused" | "totalsEnabled" | "giftTriggerEnabled" | "listEnabled" | "taggingEnabled";

export type WhatsAppPostingSettingsInput = Partial<
  Pick<WhatsAppPostingSettings, ChurchSwitch | "giftWaitSeconds" | "maxMentionsPerPost">
>;

const SETTINGS_FIELDS = `
  postingPaused totalsEnabled giftTriggerEnabled listEnabled taggingEnabled
  giftWaitSeconds maxMentionsPerPost maxMentionsCeiling
`;

export const GET_WHATSAPP_POSTING_SETTINGS = gql`
  query GetWhatsappPostingSettings {
    whatsappPostingSettings { ${SETTINGS_FIELDS} }
  }
`;

export interface WhatsappPostingSettingsData {
  whatsappPostingSettings: WhatsAppPostingSettings;
}

export const UPDATE_WHATSAPP_POSTING_SETTINGS = gql`
  mutation UpdateWhatsappPostingSettings($input: WhatsAppPostingSettingsInput!) {
    updateWhatsappPostingSettings(input: $input) {
      success
      message
      settings { ${SETTINGS_FIELDS} }
    }
  }
`;

export interface UpdateWhatsappPostingSettingsData {
  updateWhatsappPostingSettings: { success: boolean; message: string; settings: WhatsAppPostingSettings | null };
}

export interface UpdateWhatsappPostingSettingsVars {
  input: WhatsAppPostingSettingsInput;
}

/** The server's enum values. */
export type CampaignPostingSwitch = "TOTALS" | "GIFT_TRIGGER" | "LIST" | "TAGGING";

export interface PostingDecision {
  on: boolean;
  churchOn: boolean;
  campaignOn: boolean;
  /** Plain words, shown as they are; empty when on. */
  reason: string;
  nextPostAt: string | null;
  groupId: string;
}

export interface CampaignPostingState {
  campaignId: string;
  paused: boolean;
  totals: PostingDecision;
  giftTrigger: PostingDecision;
  list: PostingDecision;
  tagging: PostingDecision;
}

const DECISION = "on churchOn campaignOn reason nextPostAt groupId";
const STATE_FIELDS = `
  campaignId paused
  totals { ${DECISION} } giftTrigger { ${DECISION} } list { ${DECISION} } tagging { ${DECISION} }
`;

export const GET_CAMPAIGN_POSTING_STATE = gql`
  query GetCampaignPostingState($campaignId: ID!) {
    campaignPostingState(campaignId: $campaignId) { ${STATE_FIELDS} }
  }
`;

export interface CampaignPostingStateData {
  campaignPostingState: CampaignPostingState;
}

/** The answer carries the campaign, so every cached copy of it refreshes (P6). */
export const SET_CAMPAIGN_POSTING_SWITCH = gql`
  mutation SetCampaignPostingSwitch($campaignId: ID!, $switch: CampaignPostingSwitch!, $on: Boolean!) {
    setCampaignPostingSwitch(campaignId: $campaignId, switch: $switch, on: $on) {
      success
      message
      campaign { id dailyTotalEnabled giftTriggerEnabled listPostingEnabled whatsappMentionsEnabled }
      state { ${STATE_FIELDS} }
    }
  }
`;

export interface SetCampaignPostingSwitchData {
  setCampaignPostingSwitch: {
    success: boolean;
    message: string;
    campaign: {
      id: string;
      dailyTotalEnabled: boolean;
      giftTriggerEnabled: boolean;
      listPostingEnabled: boolean;
      whatsappMentionsEnabled: boolean;
    } | null;
    state: CampaignPostingState | null;
  };
}

export interface SetCampaignPostingSwitchVars {
  campaignId: string;
  switch: CampaignPostingSwitch;
  on: boolean;
}
