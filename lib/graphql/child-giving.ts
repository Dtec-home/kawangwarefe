/**
 * Giving for children (ADR-0026, S4). Hand-written against church_BE
 * `api_schema/child_giving_api.py`. The give, desk and C2B line inputs carry
 * `childAllocations` / `forMyself` (see lib/family-giving/split.ts).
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
  givesForChildren: boolean;
  shares: ChildShare[];
  children: ChildShare[];
}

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
}

export interface ChildShareInput {
  childId: string;
  amount: string;
}

export const CHILD_SPLIT_PREVIEW: TypedDocumentNode<
  { childSplitPreview: ChildSplitPreview },
  { purposeId: string; amount: string; parentId?: string | null }
> = gql`
  query ChildSplitPreview($purposeId: ID!, $amount: Decimal!, $parentId: ID) {
    childSplitPreview(purposeId: $purposeId, amount: $amount, parentId: $parentId) {
      applies
      givesForChildren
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

export const SET_PURPOSE_GIVES_FOR_CHILDREN: TypedDocumentNode<
  { setPurposeGivesForChildren: ChildGivingResult },
  { purposeId: string; on: boolean }
> = gql`
  mutation SetPurposeGivesForChildren($purposeId: ID!, $on: Boolean!) {
    setPurposeGivesForChildren(purposeId: $purposeId, on: $on) {
      success
      message
      code
    }
  }
`;

export const RESPLIT_CONTRIBUTION: TypedDocumentNode<
  { resplitContribution: ChildGivingResult },
  { groupId: string; purposeId: string; allocations: ChildShareInput[] | null; forMyself: boolean; reason: string }
> = gql`
  mutation ResplitContribution(
    $groupId: ID!
    $purposeId: ID!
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
