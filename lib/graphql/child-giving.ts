/**
 * Giving for children (ADR-0026 S4, ADR-0027 the KIDS code). Hand-written
 * against church_BE `api_schema/child_giving_api.py`. The give, desk and C2B
 * line inputs carry `forChildren` / `childAllocations` / `forMyself` (see
 * lib/family-giving/split.ts).
 */

import { gql, type TypedDocumentNode } from "@apollo/client";

export interface ChildShare {
  childId: string;
  firstName: string;
  fullName: string;
  amount: string;
}

export interface ChildSplitPreview {
  applies: boolean;
  /** ADR-0026 name of kidsCodeOn */
  givesForChildren: boolean;
  /** The children's code is on for this campaign, department or purpose (ADR-0027) */
  kidsCodeOn: boolean;
  /** The Pay Bill account number for giving here for one's children, e.g. "SHAMBA-KIDS" */
  kidsCode: string;
  shares: ChildShare[];
  children: ChildShare[];
}

export type KidsCodeTarget = "CAMPAIGN" | "DEPARTMENT" | "PURPOSE";

export interface ChildPaidRow {
  childId: string;
  childName: string;
  memberNumber: string;
  parentNames: string[];
  total: string;
  gifts: number;
  lastGivenAt: string;
}

export interface ChildGivingResult {
  success: boolean;
  message: string;
  code: string | null;
  kidsCode?: string | null;
}

export interface ChildShareInput {
  childId: string;
  amount: string;
}

export interface ChildSplitTarget {
  purposeId?: string | null;
  categoryId?: string | null;
  campaignId?: string | null;
}

export const CHILD_SPLIT_PREVIEW: TypedDocumentNode<
  { childSplitPreview: ChildSplitPreview },
  ChildSplitTarget & { amount: string; parentId?: string | null }
> = gql`
  query ChildSplitPreview($purposeId: ID, $categoryId: ID, $campaignId: ID, $amount: Decimal!, $parentId: ID) {
    childSplitPreview(
      purposeId: $purposeId
      categoryId: $categoryId
      campaignId: $campaignId
      amount: $amount
      parentId: $parentId
    ) {
      applies
      givesForChildren
      kidsCodeOn
      kidsCode
      shares {
        childId
        firstName
        fullName
        amount
      }
      children {
        childId
        firstName
        fullName
        amount
      }
    }
  }
`;

export const CHILDREN_PAID_FOR: TypedDocumentNode<
  { childrenPaidFor: ChildPaidRow[] },
  { purposeId: string; dateFrom?: string | null; dateTo?: string | null }
> = gql`
  query ChildrenPaidFor($purposeId: ID!, $dateFrom: Date, $dateTo: Date) {
    childrenPaidFor(purposeId: $purposeId, dateFrom: $dateFrom, dateTo: $dateTo) {
      childId
      childName
      memberNumber
      parentNames
      total
      gifts
      lastGivenAt
    }
  }
`;

/** The children's code ("<code>-KIDS") of a campaign, department or purpose (admin or treasurer). */
export const SET_KIDS_CODE: TypedDocumentNode<
  { setKidsCode: ChildGivingResult },
  { target: KidsCodeTarget; id: string; on: boolean }
> = gql`
  mutation SetKidsCode($target: KidsCodeTarget!, $id: ID!, $on: Boolean!) {
    setKidsCode(target: $target, id: $id, on: $on) {
      success
      message
      code
      kidsCode
    }
  }
`;

export const RESPLIT_CONTRIBUTION: TypedDocumentNode<
  { resplitContribution: ChildGivingResult },
  { groupId: string; purposeId: string | null; allocations: ChildShareInput[] | null; forMyself: boolean; reason: string }
> = gql`
  mutation ResplitContribution(
    $groupId: ID!
    $purposeId: ID
    $allocations: [ChildShareInput!]
    $forMyself: Boolean!
    $reason: String!
  ) {
    resplitContribution(
      groupId: $groupId
      purposeId: $purposeId
      allocations: $allocations
      forMyself: $forMyself
      reason: $reason
    ) {
      success
      message
      code
    }
  }
`;
