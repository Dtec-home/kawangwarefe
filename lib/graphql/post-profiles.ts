/**
 * WhatsApp post profiles (S6, ADR-0020; contract REPORTS_STATEMENT_WHATSAPP/02 §S6).
 * Written against church_BE/fundraising/api/post_profiles.py.
 */

import { gql } from "@apollo/client";

import type { PostBlock, PostBlockInput } from "@/lib/whatsapp-posts/types";

export type PostProfileKind = "totals" | "list";
export type ListSort = "amount_desc" | "name";

export interface PostProfile {
  id: string;
  name: string;
  kind: PostProfileKind;
  scheduleKind: string;
  intervalMinutes: number;
  windowStart: string;
  windowEnd: string;
  daysOfWeek: number[];
  fixedTimes: string[];
  finalPostTime: string | null;
  onlyWhenChanged: boolean;
  postWhenZero: boolean;
  layout: PostBlock[];
  introText: string;
  closingText: string;
  groupId: string;
  isChurchDefault: boolean;
  departmentId: string | null;
  departmentName: string | null;
  listSort: ListSort;
  listShowAmounts: boolean;
  listIncludeGuests: boolean;
  usedByCampaigns: number;
  canEdit: boolean;
}

export interface PostProfileInput {
  name?: string;
  kind?: PostProfileKind;
  departmentId?: string | null;
  scheduleKind?: string;
  intervalMinutes?: number;
  windowStart?: string;
  windowEnd?: string;
  daysOfWeek?: number[];
  fixedTimes?: string[];
  finalPostTime?: string | null;
  onlyWhenChanged?: boolean;
  postWhenZero?: boolean;
  layout?: PostBlockInput[];
  introText?: string;
  closingText?: string;
  groupId?: string;
  isChurchDefault?: boolean;
  listSort?: ListSort;
  listShowAmounts?: boolean;
  listIncludeGuests?: boolean;
}

const BLOCK = `block enabled label description`;

const PROFILE_FIELDS = `
  id name kind scheduleKind intervalMinutes windowStart windowEnd daysOfWeek fixedTimes finalPostTime
  onlyWhenChanged postWhenZero layout { ${BLOCK} } introText closingText groupId isChurchDefault
  departmentId departmentName listSort listShowAmounts listIncludeGuests usedByCampaigns canEdit
`;

export const GET_POST_PROFILES = gql`
  query GetWhatsappPostProfiles($kind: String, $departmentId: ID) {
    whatsappPostProfiles(kind: $kind, departmentId: $departmentId) { ${PROFILE_FIELDS} }
  }
`;
export interface PostProfilesData { whatsappPostProfiles: PostProfile[] }

export const GET_POST_BLOCKS = gql`
  query GetWhatsappPostBlocks { whatsappPostBlocks { ${BLOCK} } }
`;
export interface PostBlocksData { whatsappPostBlocks: PostBlock[] }

export const CREATE_POST_PROFILE = gql`
  mutation CreateWhatsappPostProfile($input: WhatsAppPostProfileInput!) {
    createWhatsappPostProfile(input: $input) { success message profile { ${PROFILE_FIELDS} } }
  }
`;
export interface CreatePostProfileData {
  createWhatsappPostProfile: { success: boolean; message: string; profile: PostProfile | null };
}

export const UPDATE_POST_PROFILE = gql`
  mutation UpdateWhatsappPostProfile($id: ID!, $input: WhatsAppPostProfileInput!) {
    updateWhatsappPostProfile(id: $id, input: $input) { success message profile { ${PROFILE_FIELDS} } }
  }
`;
export interface UpdatePostProfileData {
  updateWhatsappPostProfile: { success: boolean; message: string; profile: PostProfile | null };
}

export const DELETE_POST_PROFILE = gql`
  mutation DeleteWhatsappPostProfile($id: ID!) { deleteWhatsappPostProfile(id: $id) { success message } }
`;
export interface DeletePostProfileData { deleteWhatsappPostProfile: { success: boolean; message: string } }

export interface CampaignPostProfiles {
  campaignId: string;
  totalsProfileId: string | null;
  listProfileId: string | null;
  effectiveTotalsProfile: { id: string; name: string } | null;
  effectiveListProfile: { id: string; name: string } | null;
  totalsPostingEnabled: boolean;
  listPostingEnabled: boolean;
  campaignGroupId: string;
}

export const GET_CAMPAIGN_POST_PROFILES = gql`
  query GetCampaignPostProfiles($campaignId: ID!) {
    campaignPostProfiles(campaignId: $campaignId) {
      campaignId totalsProfileId listProfileId totalsPostingEnabled listPostingEnabled campaignGroupId
      effectiveTotalsProfile { id name } effectiveListProfile { id name }
    }
  }
`;
export interface CampaignPostProfilesData { campaignPostProfiles: CampaignPostProfiles }

export const SET_CAMPAIGN_POST_PROFILES = gql`
  mutation SetCampaignPostProfiles(
    $campaignId: ID!, $totalsProfileId: ID, $listProfileId: ID,
    $totalsPostingEnabled: Boolean, $listPostingEnabled: Boolean
  ) {
    setCampaignPostProfiles(
      campaignId: $campaignId, totalsProfileId: $totalsProfileId, listProfileId: $listProfileId,
      totalsPostingEnabled: $totalsPostingEnabled, listPostingEnabled: $listPostingEnabled
    ) { success message }
  }
`;
export interface SetCampaignPostProfilesData { setCampaignPostProfiles: { success: boolean; message: string } }

export const PREVIEW_CAMPAIGN_POST = gql`
  query PreviewCampaignPost($campaignId: ID!, $profileId: ID!) {
    previewCampaignPost(campaignId: $campaignId, profileId: $profileId) { parts groupId nextSlotAt }
  }
`;
export interface PreviewCampaignPostData {
  previewCampaignPost: { parts: string[]; groupId: string; nextSlotAt: string | null };
}

export const SEND_CAMPAIGN_POST_NOW = gql`
  mutation SendCampaignPostNow($campaignId: ID!, $profileId: ID!) {
    sendCampaignPostNow(campaignId: $campaignId, profileId: $profileId) { success message }
  }
`;
export interface SendCampaignPostNowData { sendCampaignPostNow: { success: boolean; message: string } }

export interface CampaignPostLog {
  at: string;
  kind: PostProfileKind;
  profileName: string | null;
  groupId: string;
  parts: number;
  contributorCount: number;
  totalAmount: string;
  status: string;
  error: string;
}

export const GET_CAMPAIGN_POST_HISTORY = gql`
  query GetCampaignPostHistory($campaignId: ID!, $limit: Int) {
    campaignPostHistory(campaignId: $campaignId, limit: $limit) {
      at kind profileName groupId parts contributorCount totalAmount status error
    }
  }
`;
export interface CampaignPostHistoryData { campaignPostHistory: CampaignPostLog[] }
