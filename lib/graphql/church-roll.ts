/**
 * The church roll: who is a real member of the church, from the clerk's list.
 * Hand-written against church_BE `api_schema/church_roll_api.py`.
 */

import { gql, type TypedDocumentNode } from "@apollo/client";

export type RollRowState = "ready" | "review" | "applied" | "skipped";
export type ChurchMembership = "unchecked" | "member" | "not_member";

export interface RollPerson {
  id: string;
  fullName: string;
  memberNumber: string;
  churchMembership: ChurchMembership;
  churchRollNumber: string;
}

export interface RollCandidate {
  member_id: number;
  member_number: string;
  name: string;
  why: string;
}

export interface RollRow {
  id: string;
  lineNo: number;
  name: string;
  phones: string[];
  rollNumber: string;
  rollStatus: string;
  match: string;
  decision: "pending" | "link" | "create" | "skip";
  state: RollRowState;
  candidates: RollCandidate[];
  person: RollPerson | null;
  note: string;
}

export interface RollBatchSummary {
  id: string;
  sourceName: string;
  status: "review" | "applied" | "undone";
  createdAt: string;
}

export interface RollBatch extends RollBatchSummary {
  counts: { total: number; ready: number; review: number; applied: number; skipped: number; new: number };
  rows: RollRow[];
}

export interface GivingLine {
  key: string;
  label: string;
  people: number;
  gifts: number;
  total: string;
}

interface Result {
  success: boolean;
  message: string;
}

export const MEMBERSHIP_LABEL: Record<ChurchMembership, string> = {
  unchecked: "Not checked",
  member: "Church member",
  not_member: "Not a member",
};

export const ROLL_MATCH_LABEL: Record<string, string> = {
  agrees: "Phone and name agree",
  phone_only: "Same phone, different name",
  name_only: "Same name, phone not confirmed",
  several: "Several people fit",
  new: "Not in the system",
};

const PERSON = `id fullName memberNumber churchMembership churchRollNumber`;
const ROW = `id lineNo name phones rollNumber rollStatus match decision state candidates note person { ${PERSON} }`;
const BATCH = `id sourceName status createdAt`;

export const CHURCH_MEMBERSHIP_COUNTS: TypedDocumentNode<
  { churchMembershipCounts: { member: number; notMember: number; unchecked: number } },
  Record<string, never>
> = gql`query ChurchMembershipCounts { churchMembershipCounts { member notMember unchecked } }`;

export const CHURCH_ROLL_BATCHES: TypedDocumentNode<
  { churchRollBatches: RollBatchSummary[] },
  Record<string, never>
> = gql`query ChurchRollBatches { churchRollBatches { ${BATCH} } }`;

export const CHURCH_ROLL_BATCH: TypedDocumentNode<{ churchRollBatch: RollBatch | null }, { id: string }> = gql`
  query ChurchRollBatch($id: ID!) {
    churchRollBatch(id: $id) {
      ${BATCH}
      counts { total ready review applied skipped new }
      rows { ${ROW} }
    }
  }
`;

export const CHURCH_ROLL_PEOPLE: TypedDocumentNode<{ churchRollPeople: RollPerson[] }, { search: string }> = gql`
  query ChurchRollPeople($search: String!) { churchRollPeople(search: $search) { ${PERSON} } }
`;

export const UPLOAD_CHURCH_ROLL: TypedDocumentNode<
  { uploadChurchRoll: Result & { batch: RollBatchSummary | null } },
  { content: string; fileType: string; sourceName: string }
> = gql`
  mutation UploadChurchRoll($content: String!, $fileType: String!, $sourceName: String!) {
    uploadChurchRoll(content: $content, fileType: $fileType, sourceName: $sourceName) {
      success message batch { ${BATCH} }
    }
  }
`;

export const RESOLVE_CHURCH_ROLL_ROW: TypedDocumentNode<
  { resolveChurchRollRow: Result },
  { rowId: string; action: string; memberId?: string }
> = gql`
  mutation ResolveChurchRollRow($rowId: ID!, $action: String!, $memberId: ID) {
    resolveChurchRollRow(rowId: $rowId, action: $action, memberId: $memberId) { success message }
  }
`;

export const APPLY_CHURCH_ROLL: TypedDocumentNode<{ applyChurchRoll: Result }, { batchId: string }> = gql`
  mutation ApplyChurchRoll($batchId: ID!) { applyChurchRoll(batchId: $batchId) { success message } }
`;

export const LEAVE_OUT_NEW_PEOPLE: TypedDocumentNode<
  { leaveOutNewChurchRollPeople: Result },
  { batchId: string }
> = gql`
  mutation LeaveOutNewChurchRollPeople($batchId: ID!) {
    leaveOutNewChurchRollPeople(batchId: $batchId) { success message }
  }
`;

export const UNDO_CHURCH_ROLL: TypedDocumentNode<{ undoChurchRoll: Result }, { batchId: string }> = gql`
  mutation UndoChurchRoll($batchId: ID!) { undoChurchRoll(batchId: $batchId) { success message } }
`;

export const SET_CHURCH_MEMBERSHIP: TypedDocumentNode<
  { setChurchMembership: Result & { person: RollPerson | null } },
  { memberId: string; membership: ChurchMembership }
> = gql`
  mutation SetChurchMembership($memberId: ID!, $membership: String!) {
    setChurchMembership(memberId: $memberId, membership: $membership) { success message person { ${PERSON} } }
  }
`;

export const GIVING_BY_CHURCH_MEMBERSHIP: TypedDocumentNode<
  { givingByChurchMembership: GivingLine[] },
  { dateFrom: string | null; dateTo: string | null }
> = gql`
  query GivingByChurchMembership($dateFrom: Date, $dateTo: Date) {
    givingByChurchMembership(dateFrom: $dateFrom, dateTo: $dateTo) { key label people gifts total }
  }
`;

export interface GiverMessageSettings {
  receiptsToLookedUpNumbers: boolean;
  lookedUpPeople: number;
}

export const GIVER_MESSAGE_SETTINGS: TypedDocumentNode<
  { giverMessageSettings: GiverMessageSettings },
  Record<string, never>
> = gql`query GiverMessageSettings { giverMessageSettings { receiptsToLookedUpNumbers lookedUpPeople } }`;

export const SET_RECEIPTS_TO_LOOKED_UP: TypedDocumentNode<
  { setReceiptsToLookedUpNumbers: Result & { settings: GiverMessageSettings | null } },
  { enabled: boolean }
> = gql`
  mutation SetReceiptsToLookedUpNumbers($enabled: Boolean!) {
    setReceiptsToLookedUpNumbers(enabled: $enabled) {
      success message settings { receiptsToLookedUpNumbers lookedUpPeople }
    }
  }
`;
