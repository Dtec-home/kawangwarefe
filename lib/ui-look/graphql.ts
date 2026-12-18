/**
 * GraphQL for the look preference (02_CONTRACTS.md §2.2).
 */

import { gql } from "@apollo/client";

export const UI_LOOK_STATE_FIELDS = gql`
  fragment UiLookStateFields on UiLookState {
    look
    chosen
    canChoose
    showBanner
  }
`;

export const GET_UI_LOOK = gql`
  ${UI_LOOK_STATE_FIELDS}
  query GetUiLook {
    uiLook {
      ...UiLookStateFields
    }
  }
`;

export const SET_UI_LOOK = gql`
  ${UI_LOOK_STATE_FIELDS}
  mutation SetUiLook($look: UiLook!) {
    setUiLook(look: $look) {
      ...UiLookStateFields
    }
  }
`;

export const SNOOZE_UI_BANNER = gql`
  ${UI_LOOK_STATE_FIELDS}
  mutation SnoozeUiBanner($days: Int) {
    snoozeUiBanner(days: $days) {
      ...UiLookStateFields
    }
  }
`;

export const SEND_UI_FEEDBACK = gql`
  mutation SendUiFeedback($input: UiFeedbackInput!) {
    sendUiFeedback(input: $input)
  }
`;

export interface UiLookStateData {
  look: "CLASSIC" | "NEW";
  chosen: "CLASSIC" | "NEW" | null;
  canChoose: boolean;
  showBanner: boolean;
}

export interface GetUiLookData {
  uiLook: UiLookStateData;
}

export interface SetUiLookData {
  setUiLook: UiLookStateData;
}

export interface SnoozeUiBannerData {
  snoozeUiBanner: UiLookStateData;
}

export type UiFeedbackReason = "cant_find" | "slower" | "prefer_old";

export interface UiFeedbackInput {
  fromLook: "CLASSIC" | "NEW";
  toLook: "CLASSIC" | "NEW";
  reasons: UiFeedbackReason[];
  comment?: string;
  path?: string;
}

// ── Church-wide look (admins only, S3: US-C5, US-C6) ───────────────────────

export const UI_ROLLOUT_FIELDS = gql`
  fragment UiRolloutFields on UiRolloutState {
    defaultLook
    allowChoice
    showBanner
    counts {
      onNew
      onClassic
      following
      switchedBack30d
    }
    recentReasons {
      reason
      count
    }
    recentComments
  }
`;

export const GET_UI_ROLLOUT = gql`
  ${UI_ROLLOUT_FIELDS}
  query GetUiRollout {
    uiRollout {
      ...UiRolloutFields
    }
  }
`;

export const UPDATE_UI_ROLLOUT = gql`
  ${UI_ROLLOUT_FIELDS}
  mutation UpdateUiRollout($input: UiRolloutInput!) {
    updateUiRollout(input: $input) {
      ...UiRolloutFields
    }
  }
`;

export interface UiRolloutData {
  defaultLook: "CLASSIC" | "NEW";
  allowChoice: boolean;
  showBanner: boolean;
  counts: { onNew: number; onClassic: number; following: number; switchedBack30d: number };
  recentReasons: { reason: string; count: number }[];
  recentComments: string[];
}

export interface UiRolloutInput {
  defaultLook?: "CLASSIC" | "NEW";
  allowChoice?: boolean;
  showBanner?: boolean;
}
