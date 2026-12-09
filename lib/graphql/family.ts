/**
 * Parents and children, second-parent requests and the family list import
 * (ADR-0026, S3). Hand-written against church_BE `api_schema/family_api.py`.
 */

import { gql, type TypedDocumentNode } from "@apollo/client";

export interface FamilyMember {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  memberNumber: string;
  isMinor: boolean;
  dateOfBirth: string | null;
  isContactParent: boolean;
}

export interface FamilyChild extends FamilyMember {
  parentNames: string[];
}

export interface MemberFamily {
  member: FamilyMember;
  parents: FamilyMember[];
  children: FamilyMember[];
}

export interface FamilyResult {
  success: boolean;
  message: string;
  family: MemberFamily | null;
}

export interface ParentLinkRequest {
  id: string;
  child: FamilyMember;
  parent: FamilyMember;
  requestedBy: FamilyMember;
  relationship: string;
  status: string;
  createdAt: string;
}

export type RowState = "ready" | "review" | "waiting" | "applied" | "duplicate" | "skipped";

export interface ParentCandidate {
  member_id: number;
  member_number: string;
  name: string;
  gifts: number;
  children: number;
}

export interface ChildCandidate {
  member_id: number;
  member_number: string;
  name: string;
  parents: string;
}

export interface FamilyImportRow {
  id: string;
  entryNo: number;
  parentName: string;
  childName: string;
  state: RowState;
  parentStatus: string;
  parentCandidates: ParentCandidate[];
  parent: FamilyMember | null;
  newParentName: string | null;
  newParentPhone: string | null;
  childStatus: string;
  childCandidates: ChildCandidate[];
  child: FamilyMember | null;
  newChildName: string | null;
  childFlagged: boolean;
  duplicateOfId: string | null;
  note: string;
  appliedAt: string | null;
}

export interface FamilyImportCounts {
  total: number;
  ready: number;
  review: number;
  waiting: number;
  applied: number;
  duplicate: number;
  skipped: number;
}

export interface FamilyImportBatch {
  id: string;
  sourceName: string;
  status: "review" | "applied" | "undone";
  createdAt: string;
  appliedAt: string | null;
  uploadedBy: string | null;
  counts: FamilyImportCounts;
}

export interface FamilyImportBatchWithRows extends FamilyImportBatch {
  rows: FamilyImportRow[];
}

export interface BatchResult {
  success: boolean;
  message: string;
  batch: FamilyImportBatch | null;
}

const MEMBER = `id firstName lastName fullName memberNumber isMinor dateOfBirth isContactParent`;
const FAMILY = `member { ${MEMBER} } parents { ${MEMBER} } children { ${MEMBER} }`;
const COUNTS = `counts { total ready review waiting applied duplicate skipped }`;
const BATCH = `id sourceName status createdAt appliedAt uploadedBy ${COUNTS}`;
const ROW = `id entryNo parentName childName state parentStatus parentCandidates parent { ${MEMBER} }
  newParentName newParentPhone childStatus childCandidates child { ${MEMBER} } newChildName childFlagged
  duplicateOfId note appliedAt`;

export const MY_FAMILY: TypedDocumentNode<{ myFamily: { children: FamilyChild[] } | null }> = gql`
  query MyFamily {
    myFamily {
      children {
        ${MEMBER}
        parentNames
      }
    }
  }
`;

export const MEMBER_FAMILY: TypedDocumentNode<{ memberFamily: MemberFamily }, { memberId: string }> = gql`
  query MemberFamily($memberId: ID!) {
    memberFamily(memberId: $memberId) {
      ${FAMILY}
    }
  }
`;

export const LINK_PARENT: TypedDocumentNode<
  { linkParent: FamilyResult },
  { childId: string; parentId: string; relationship: string }
> = gql`
  mutation LinkParent($childId: ID!, $parentId: ID!, $relationship: String) {
    linkParent(childId: $childId, parentId: $parentId, relationship: $relationship) {
      success
      message
      family { ${FAMILY} }
    }
  }
`;

export const UNLINK_PARENT: TypedDocumentNode<
  { unlinkParent: FamilyResult },
  { childId: string; parentId: string }
> = gql`
  mutation UnlinkParent($childId: ID!, $parentId: ID!) {
    unlinkParent(childId: $childId, parentId: $parentId) {
      success
      message
    }
  }
`;

export const REQUEST_SECOND_PARENT: TypedDocumentNode<
  { requestSecondParent: FamilyResult },
  { childId: string; memberNumber: string; relationship: string }
> = gql`
  mutation RequestSecondParent($childId: ID!, $memberNumber: String!, $relationship: String) {
    requestSecondParent(childId: $childId, memberNumber: $memberNumber, relationship: $relationship) {
      success
      message
    }
  }
`;

export const PARENT_LINK_REQUESTS: TypedDocumentNode<{ parentLinkRequests: ParentLinkRequest[] }> = gql`
  query ParentLinkRequests {
    parentLinkRequests {
      id
      relationship
      status
      createdAt
      child { ${MEMBER} }
      parent { ${MEMBER} }
      requestedBy { ${MEMBER} }
    }
  }
`;

export const DECIDE_PARENT_LINK_REQUEST: TypedDocumentNode<
  { decideParentLinkRequest: FamilyResult },
  { id: string; approve: boolean }
> = gql`
  mutation DecideParentLinkRequest($id: ID!, $approve: Boolean!) {
    decideParentLinkRequest(id: $id, approve: $approve) {
      success
      message
    }
  }
`;

export const FAMILY_IMPORT_BATCHES: TypedDocumentNode<{ familyImportBatches: FamilyImportBatch[] }> = gql`
  query FamilyImportBatches {
    familyImportBatches { ${BATCH} }
  }
`;

export const FAMILY_IMPORT_BATCH: TypedDocumentNode<
  { familyImportBatch: FamilyImportBatchWithRows | null },
  { id: string }
> = gql`
  query FamilyImportBatch($id: ID!) {
    familyImportBatch(id: $id) {
      ${BATCH}
      rows { ${ROW} }
    }
  }
`;

export const UPLOAD_FAMILY_LIST: TypedDocumentNode<
  { uploadFamilyList: BatchResult },
  { text: string; sourceName: string }
> = gql`
  mutation UploadFamilyList($text: String!, $sourceName: String!) {
    uploadFamilyList(text: $text, sourceName: $sourceName) {
      success
      message
      batch { ${BATCH} }
    }
  }
`;

export interface ResolveVars {
  rowId: string;
  action: string;
  memberId?: string | null;
  phone?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}

export const RESOLVE_FAMILY_IMPORT_ROW: TypedDocumentNode<
  { resolveFamilyImportRow: { success: boolean; message: string; row: FamilyImportRow | null } },
  ResolveVars
> = gql`
  mutation ResolveFamilyImportRow(
    $rowId: ID!
    $action: String!
    $memberId: ID
    $phone: String
    $firstName: String
    $lastName: String
  ) {
    resolveFamilyImportRow(
      rowId: $rowId
      action: $action
      memberId: $memberId
      phone: $phone
      firstName: $firstName
      lastName: $lastName
    ) {
      success
      message
      row { ${ROW} }
    }
  }
`;

const batchMutation = (name: string, field: string) => gql`
  mutation ${name}($batchId: ID!) {
    ${field}(batchId: $batchId) {
      success
      message
      batch { ${BATCH} }
    }
  }
`;

export const APPLY_FAMILY_IMPORT: TypedDocumentNode<{ applyFamilyImport: BatchResult }, { batchId: string }> =
  batchMutation("ApplyFamilyImport", "applyFamilyImport");
export const UNDO_FAMILY_IMPORT: TypedDocumentNode<{ undoFamilyImport: BatchResult }, { batchId: string }> =
  batchMutation("UndoFamilyImport", "undoFamilyImport");
export const RECHECK_FAMILY_IMPORT: TypedDocumentNode<{ recheckFamilyImport: BatchResult }, { batchId: string }> =
  batchMutation("RecheckFamilyImport", "recheckFamilyImport");

export const FAMILY_MEMBER_SEARCH: TypedDocumentNode<
  { membersList: { items: { id: string; fullName: string; memberNumber: string }[] } },
  { search: string }
> = gql`
  query FamilyMemberSearch($search: String) {
    membersList(search: $search, limit: 8, offset: 0) {
      items {
        id
        fullName
        memberNumber
      }
    }
  }
`;

/** Plain-words labels for the review table. */
export const STATE_LABEL: Record<RowState, string> = {
  ready: "Ready",
  review: "Needs review",
  waiting: "Waiting",
  applied: "Applied",
  duplicate: "Repeat",
  skipped: "Skipped",
};

export const PARENT_STATUS_LABEL: Record<string, string> = {
  exact: "Exact match",
  loose: "Likely match",
  several: "Several matches",
  none: "Not a member",
  confirmed: "Confirmed",
  create: "Will be added",
  skip: "Skipped",
};

export const CHILD_STATUS_LABEL: Record<string, string> = {
  existing: "Already linked",
  similar: "Similar name",
  new: "New child",
  confirmed: "Confirmed",
  skip: "Skipped",
};
