/**
 * GraphQL documents for giving to a fundraising campaign (lane S1-UI-B;
 * owned by S5-UI-I from S5, which added the champion code).
 *
 * Typed with lib/types/fundraising.ts (frozen contract).
 */

import { gql } from "@apollo/client";
import type { CampaignProgress, PaymentInstructions, PublicCampaign } from "@/lib/types/fundraising";

const PROGRESS_FIELDS = `
  target
  raised
  remaining
  percent
  donorCount
  giftCount
  pledged
`;

/** The public, aggregates-only view the give panel needs. */
export const PUBLIC_CAMPAIGN_FOR_GIVING = gql`
  query PublicCampaignForGiving($slug: String!) {
    publicCampaign(slug: $slug) {
      slug
      title
      summary
      isAcceptingGifts
      categoryId
      purposeId
      campaignId
      paymentInstructions {
        paybillNumber
        accountReference
        text
      }
      progress {
        ${PROGRESS_FIELDS}
      }
    }
  }
`;

export type GivingCampaign = Pick<
  PublicCampaign,
  "slug" | "title" | "summary" | "isAcceptingGifts" | "categoryId" | "purposeId" | "campaignId"
> & {
  paymentInstructions: PaymentInstructions;
  progress: CampaignProgress;
};

export interface PublicCampaignForGivingData {
  publicCampaign: GivingCampaign | null;
}

/** Single-category STK push tagged with the campaign. */
export const INITIATE_CAMPAIGN_CONTRIBUTION = gql`
  mutation InitiateCampaignContribution(
    $phoneNumber: String!
    $amount: String!
    $categoryId: ID!
    $purposeId: ID
    $campaignId: ID
    $championCode: String
    $forChildren: Boolean
    $childAllocations: [ChildShareInput!]
  ) {
    initiateContribution(
      phoneNumber: $phoneNumber
      amount: $amount
      categoryId: $categoryId
      purposeId: $purposeId
      campaignId: $campaignId
      championCode: $championCode
      forChildren: $forChildren
      childAllocations: $childAllocations
    ) {
      success
      message
      checkoutRequestId
      contribution {
        id
      }
    }
  }
`;

export interface InitiateCampaignContributionVars {
  phoneNumber: string;
  amount: string;
  categoryId: string;
  /** Only sent when the campaign targets a purpose. */
  purposeId?: string;
  campaignId: string;
  /** Only sent when the gift comes through a champion's link. */
  championCode?: string;
  /** ADR-0027: for the signed-in giver's children (only where the campaign's children's code is on). */
  forChildren?: boolean;
  childAllocations?: { childId: string; amount: string }[];
}

export interface InitiateCampaignContributionData {
  initiateContribution: {
    success: boolean;
    message: string;
    checkoutRequestId: string | null;
    contribution: { id: string } | null;
  };
}

/**
 * Campaigns still receiving money (active or closed) that a manual-entry line
 * can be tagged with.
 * `givingCampaigns` is open to recorders as well as staff (titles and
 * departments only), aliased so the data shape stays `campaigns`.
 */
export const ACTIVE_CAMPAIGNS_FOR_LINES = gql`
  query ActiveCampaignsForLines {
    campaigns: givingCampaigns {
      id
      title
      categoryId
      categoryName
      isClosed
    }
  }
`;

export interface LineCampaignOption {
  id: string;
  title: string;
  categoryId: string;
  categoryName: string;
  isClosed: boolean;
}

export interface ActiveCampaignsForLinesData {
  campaigns: LineCampaignOption[];
}
