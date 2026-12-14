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
