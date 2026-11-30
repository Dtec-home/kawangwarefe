/**
 * Campaign scope documents (ADR-0021, REPORTS_STATEMENT_WHATSAPP S7).
 *
 * campaignScopeEnabled: the CAMPAIGN_PURPOSE_SCOPE_ENABLED switch; while off the
 * form offers only "gifts to this campaign" and "all department giving".
 * campaignScopePreview: what a campaign would start with and what the running
 * department campaign keeps, for the create and edit form.
 */

import { gql } from "@apollo/client";

import type { CampaignCountFrom, CampaignCountingMode, CampaignScopePreview } from "@/lib/types/fundraising";

export const GET_CAMPAIGN_SCOPE_ENABLED = gql`
  query GetCampaignScopeEnabled {
    campaignScopeEnabled
  }
`;

export interface CampaignScopeEnabledData {
  campaignScopeEnabled: boolean;
}

export const GET_CAMPAIGN_SCOPE_PREVIEW = gql`
  query GetCampaignScopePreview(
    $categoryId: ID!
    $purposeId: ID
    $countingMode: CampaignCountingMode!
    $countFromMode: CampaignCountFrom!
    $countFromDate: Date
    $alsoInDepartmentCampaign: Boolean
    $excludeCampaignId: ID
  ) {
    campaignScopePreview(
      categoryId: $categoryId
      purposeId: $purposeId
      countingMode: $countingMode
      countFromMode: $countFromMode
      countFromDate: $countFromDate
      alsoInDepartmentCampaign: $alsoInDepartmentCampaign
      excludeCampaignId: $excludeCampaignId
    ) {
      startingTotal
      startingCount
      departmentCampaign {
        id
        title
      }
      departmentTotalNow
      departmentTotalAfter
      conflict
    }
  }
`;

export interface CampaignScopePreviewData {
  campaignScopePreview: CampaignScopePreview;
}

export interface CampaignScopePreviewVars {
  categoryId: string;
  purposeId: string | null;
  countingMode: CampaignCountingMode;
  countFromMode: CampaignCountFrom;
  countFromDate: string | null;
  alsoInDepartmentCampaign: boolean;
  excludeCampaignId: string | null;
}
