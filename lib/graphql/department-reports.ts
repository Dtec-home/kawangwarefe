/**
 * Yearly department reports GraphQL documents (DEPARTMENT_REPORTS, DR-6).
 *
 * Hand-written against the frozen contract in DEPARTMENT_REPORTS/02_CONTRACTS.md
 * § GraphQL and typed with lib/department-reports/types.ts. Mutations return
 * `DepartmentReportResult` / `ReportingPeriodResult` unions, resolved through
 * `__typename` (`isReportError`, `unwrapReportResult`).
 *
 * The autosave mutations select `DepartmentReportDraftFields` only: the money
 * statement is recomputed on read, so it is not fetched on every keystroke.
 */

import { gql, type TypedDocumentNode } from "@apollo/client";

import type {
  DepartmentReport,
  DepartmentReportDraft,
  DepartmentReportResult,
  FinancialNotesValue,
  ReportCommentInput,
  ReportError,
  ReportExportFormat,
  ReportInventoryItemInput,
  ReportItemInput,
  ReportItemKind,
  ReportLeaderInput,
  ReportOwnMoneyLineInput,
  ReportResponse,
  ReportSectionSpec,
  ReportingPeriod,
  ReportingPeriodInput,
  ReportingPeriodResult,
  ReportWriter,
  ReportWriterResult,
  TrackerRow,
  WriterCandidate,
} from "@/lib/department-reports/types";

// ── Fragments ────────────────────────────────────────────────────────────

export const REPORTING_PERIOD_FIELDS = gql`
  fragment ReportingPeriodFields on ReportingPeriod {
    id
    label
    startDate
    endDate
    dueDate
    status
  }
`;

export const FINANCIAL_STATEMENT_FIELDS = gql`
  fragment FinancialStatementFields on FinancialStatement {
    broughtForward
    moneyIn
    moneyOut
    carriedForward
    asOf
    lines {
      direction
      label
      amount
      note
    }
    frozen
    pendingRequisitionCount
    pendingRequisitionTotal
  }
`;

export const REPORT_ITEM_FIELDS = gql`
  fragment ReportItemFields on ReportItem {
    id
    kind
    order
    text
    fulfilsId
    carriedFromId
  }
`;

export const DEPARTMENT_REPORT_DRAFT_FIELDS = gql`
  fragment DepartmentReportDraftFields on DepartmentReport {
    id
    status
    overdue
    version
    introduction
    conclusion
    financialNote
    leaders {
      name
      roleTitle
      phone
      memberId
    }
    items {
      ...ReportItemFields
    }
    inventoryItems {
      id
      order
      item
      quantity
      condition
      note
    }
    ownMoney {
      id
      order
      date
      direction
      description
      amount
      note
    }
    missing {
      key
      reason
    }
    progress
    canEdit
    canSubmit
    canReview
    canReopen
  }
  ${REPORT_ITEM_FIELDS}
`;

export const REPORT_WRITER_FIELDS = gql`
  fragment ReportWriterFields on ReportWriter {
    id
    periodId
    departmentId
    departmentName
    member {
      id
      fullName
      memberNumber
    }
    onBehalfOf {
      id
      fullName
      memberNumber
    }
    forDepartment
    onBehalfOfLabel
    assignedBy
    assignedAt
    active
  }
`;

export const DEPARTMENT_REPORT_FIELDS = gql`
  fragment DepartmentReportFields on DepartmentReport {
    ...DepartmentReportDraftFields
    period {
      ...ReportingPeriodFields
    }
    department {
      id
      name
      code
    }
    comments {
      sectionKey
      body
      author
      createdAt
      resolved
    }
    financial {
      ...FinancialStatementFields
    }
    liveFinancial {
      ...FinancialStatementFields
    }
    childrenPaidFor {
      purposeId
      purposeName
      children
      gifts
      total
    }
    carryForwardCandidates {
      ...ReportItemFields
    }
    myRole
    writingOnBehalfOf
    preparedLine
    canManageWriters
    writers {
      ...ReportWriterFields
    }
  }
  ${DEPARTMENT_REPORT_DRAFT_FIELDS}
  ${REPORT_WRITER_FIELDS}
  ${REPORTING_PERIOD_FIELDS}
  ${FINANCIAL_STATEMENT_FIELDS}
`;

export const TRACKER_ROW_FIELDS = gql`
  fragment TrackerRowFields on TrackerRow {
    department {
      id
      name
      code
    }
    period {
      ...ReportingPeriodFields
    }
    report {
      id
      status
      overdue
      progress
      version
      canEdit
      canReview
    }
    status
    overdue
    progress
    leaderNames
    writerNames
    canManageWriters
  }
  ${REPORTING_PERIOD_FIELDS}
`;

export const REPORT_ERROR_FIELDS = gql`
  fragment ReportErrorFields on ReportError {
    code
    message
    missing {
      key
      reason
    }
  }
`;

const REPORT_RESPONSE_FIELDS = `
  success
  message
  fileData
  filename
  contentType
`;

// ── Result helpers ───────────────────────────────────────────────────────

export function isReportError(value: { __typename?: string } | null | undefined): value is ReportError {
  return value?.__typename === "ReportError";
}

/** Split a union result into the report or the error (both null when absent). */
export function unwrapReportResult<R extends DepartmentReportDraft>(
  result: DepartmentReportResult<R> | null | undefined,
): { report: R | null; error: ReportError | null } {
  if (!result) return { report: null, error: null };
  if (isReportError(result)) return { report: null, error: result };
  return { report: result, error: null };
}

// ── Queries ──────────────────────────────────────────────────────────────

export const GET_REPORT_SECTION_SPECS: TypedDocumentNode<
  { reportSectionSpecs: ReportSectionSpec[] },
  Record<string, never>
> = gql`
  query GetReportSectionSpecs {
    reportSectionSpecs {
      key
      number
      title
      kind
      required
      minItems
      maxItems
      maxChars
    }
  }
`;

export const GET_REPORTING_PERIODS: TypedDocumentNode<
  { reportingPeriods: ReportingPeriod[] },
  Record<string, never>
> = gql`
  query GetReportingPeriods {
    reportingPeriods {
      ...ReportingPeriodFields
    }
  }
  ${REPORTING_PERIOD_FIELDS}
`;

/** Defaults to the open period when `periodId` is omitted. */
export const GET_MY_DEPARTMENT_REPORTS: TypedDocumentNode<
  { myDepartmentReports: TrackerRow[] },
  { periodId?: string | null }
> = gql`
  query GetMyDepartmentReports($periodId: ID) {
    myDepartmentReports(periodId: $periodId) {
      ...TrackerRowFields
    }
  }
  ${TRACKER_ROW_FIELDS}
`;

export const GET_DEPARTMENT_REPORT: TypedDocumentNode<
  { departmentReport: DepartmentReport | null },
  { id: string }
> = gql`
  query GetDepartmentReport($id: ID!) {
    departmentReport(id: $id) {
      ...DepartmentReportFields
    }
  }
  ${DEPARTMENT_REPORT_FIELDS}
`;

export const GET_DEPARTMENT_REPORT_TRACKER: TypedDocumentNode<
  { departmentReportTracker: TrackerRow[] },
  { periodId: string }
> = gql`
  query GetDepartmentReportTracker($periodId: ID!) {
    departmentReportTracker(periodId: $periodId) {
      ...TrackerRowFields
    }
  }
  ${TRACKER_ROW_FIELDS}
`;

export const EXPORT_DEPARTMENT_REPORT: TypedDocumentNode<
  { exportDepartmentReport: ReportResponse },
  { id: string; format: ReportExportFormat }
> = gql`
  query ExportDepartmentReport($id: ID!, $format: String!) {
    exportDepartmentReport(id: $id, format: $format) {
      ${REPORT_RESPONSE_FIELDS}
    }
  }
`;

export const EXPORT_REPORT_BOOK: TypedDocumentNode<
  { exportReportBook: ReportResponse },
  { periodId: string }
> = gql`
  query ExportReportBook($periodId: ID!) {
    exportReportBook(periodId: $periodId) {
      ${REPORT_RESPONSE_FIELDS}
    }
  }
`;

// ── Period mutations ─────────────────────────────────────────────────────

const PERIOD_RESULT = `
  __typename
  ... on ReportingPeriod {
    ...ReportingPeriodFields
  }
  ... on ReportError {
    ...ReportErrorFields
  }
`;

export const OPEN_REPORTING_PERIOD: TypedDocumentNode<
  { openReportingPeriod: ReportingPeriodResult },
  { input: ReportingPeriodInput }
> = gql`
  mutation OpenReportingPeriod($input: ReportingPeriodInput!) {
    openReportingPeriod(input: $input) {
      ${PERIOD_RESULT}
    }
  }
  ${REPORTING_PERIOD_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;

export const UPDATE_REPORTING_PERIOD: TypedDocumentNode<
  { updateReportingPeriod: ReportingPeriodResult },
  { id: string; input: ReportingPeriodInput }
> = gql`
  mutation UpdateReportingPeriod($id: ID!, $input: ReportingPeriodInput!) {
    updateReportingPeriod(id: $id, input: $input) {
      ${PERIOD_RESULT}
    }
  }
  ${REPORTING_PERIOD_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;

export const CLOSE_REPORTING_PERIOD: TypedDocumentNode<
  { closeReportingPeriod: ReportingPeriodResult },
  { id: string }
> = gql`
  mutation CloseReportingPeriod($id: ID!) {
    closeReportingPeriod(id: $id) {
      ${PERIOD_RESULT}
    }
  }
  ${REPORTING_PERIOD_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;

// ── Report mutations: drafting (autosave → draft fields only) ────────────

const DRAFT_RESULT = `
  __typename
  ... on DepartmentReport {
    ...DepartmentReportDraftFields
  }
  ... on ReportError {
    ...ReportErrorFields
  }
`;

const FULL_RESULT = `
  __typename
  ... on DepartmentReport {
    ...DepartmentReportFields
  }
  ... on ReportError {
    ...ReportErrorFields
  }
`;

type DraftResult = DepartmentReportResult<DepartmentReportDraft>;
type FullResult = DepartmentReportResult<DepartmentReport>;

export const SAVE_REPORT_TEXT: TypedDocumentNode<
  { saveReportText: DraftResult },
  { id: string; section: string; text: string }
> = gql`
  mutation SaveReportText($id: ID!, $section: String!, $text: String!) {
    saveReportText(id: $id, section: $section, text: $text) {
      ${DRAFT_RESULT}
    }
  }
  ${DEPARTMENT_REPORT_DRAFT_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;

export const SAVE_REPORT_ITEMS: TypedDocumentNode<
  { saveReportItems: DraftResult },
  { id: string; kind: ReportItemKind; items: ReportItemInput[] }
> = gql`
  mutation SaveReportItems($id: ID!, $kind: String!, $items: [ReportItemInput!]!) {
    saveReportItems(id: $id, kind: $kind, items: $items) {
      ${DRAFT_RESULT}
    }
  }
  ${DEPARTMENT_REPORT_DRAFT_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;

export const SAVE_REPORT_INVENTORY: TypedDocumentNode<
  { saveReportInventory: DraftResult },
  { id: string; items: ReportInventoryItemInput[] }
> = gql`
  mutation SaveReportInventory($id: ID!, $items: [ReportInventoryItemInput!]!) {
    saveReportInventory(id: $id, items: $items) {
      ${DRAFT_RESULT}
    }
  }
  ${DEPARTMENT_REPORT_DRAFT_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;

export const SAVE_REPORT_OWN_MONEY: TypedDocumentNode<
  { saveReportOwnMoney: DraftResult },
  { id: string; lines: ReportOwnMoneyLineInput[] }
> = gql`
  mutation SaveReportOwnMoney($id: ID!, $lines: [ReportOwnMoneyLineInput!]!) {
    saveReportOwnMoney(id: $id, lines: $lines) {
      ${DRAFT_RESULT}
    }
  }
  ${DEPARTMENT_REPORT_DRAFT_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;

export const SAVE_REPORT_LEADERS: TypedDocumentNode<
  { saveReportLeaders: DraftResult },
  { id: string; leaders: ReportLeaderInput[] }
> = gql`
  mutation SaveReportLeaders($id: ID!, $leaders: [ReportLeaderInput!]!) {
    saveReportLeaders(id: $id, leaders: $leaders) {
      ${DRAFT_RESULT}
    }
  }
  ${DEPARTMENT_REPORT_DRAFT_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;

export const SAVE_REPORT_FINANCIAL_NOTES: TypedDocumentNode<
  { saveReportFinancialNotes: DraftResult },
  { id: string } & FinancialNotesValue
> = gql`
  mutation SaveReportFinancialNotes($id: ID!, $note: String!, $lineNotes: [LineNoteInput!]!) {
    saveReportFinancialNotes(id: $id, note: $note, lineNotes: $lineNotes) {
      ${DRAFT_RESULT}
    }
  }
  ${DEPARTMENT_REPORT_DRAFT_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;

// ── Report mutations: lifecycle (full report back) ───────────────────────

export const START_DEPARTMENT_REPORT: TypedDocumentNode<
  { startDepartmentReport: FullResult },
  { periodId: string; departmentId: string }
> = gql`
  mutation StartDepartmentReport($periodId: ID!, $departmentId: ID!) {
    startDepartmentReport(periodId: $periodId, departmentId: $departmentId) {
      ${FULL_RESULT}
    }
  }
  ${DEPARTMENT_REPORT_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;

export const CARRY_FORWARD_OBJECTIVES: TypedDocumentNode<
  { carryForwardObjectives: FullResult },
  { id: string; itemIds: string[] }
> = gql`
  mutation CarryForwardObjectives($id: ID!, $itemIds: [ID!]!) {
    carryForwardObjectives(id: $id, itemIds: $itemIds) {
      ${FULL_RESULT}
    }
  }
  ${DEPARTMENT_REPORT_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;

export const SUBMIT_DEPARTMENT_REPORT: TypedDocumentNode<
  { submitDepartmentReport: FullResult },
  { id: string }
> = gql`
  mutation SubmitDepartmentReport($id: ID!) {
    submitDepartmentReport(id: $id) {
      ${FULL_RESULT}
    }
  }
  ${DEPARTMENT_REPORT_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;

export const RETURN_DEPARTMENT_REPORT: TypedDocumentNode<
  { returnDepartmentReport: FullResult },
  { id: string; comments: ReportCommentInput[] }
> = gql`
  mutation ReturnDepartmentReport($id: ID!, $comments: [ReportCommentInput!]!) {
    returnDepartmentReport(id: $id, comments: $comments) {
      ${FULL_RESULT}
    }
  }
  ${DEPARTMENT_REPORT_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;

export const APPROVE_DEPARTMENT_REPORT: TypedDocumentNode<
  { approveDepartmentReport: FullResult },
  { id: string }
> = gql`
  mutation ApproveDepartmentReport($id: ID!) {
    approveDepartmentReport(id: $id) {
      ${FULL_RESULT}
    }
  }
  ${DEPARTMENT_REPORT_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;

export const REOPEN_DEPARTMENT_REPORT: TypedDocumentNode<
  { reopenDepartmentReport: FullResult },
  { id: string; reason: string }
> = gql`
  mutation ReopenDepartmentReport($id: ID!, $reason: String!) {
    reopenDepartmentReport(id: $id, reason: $reason) {
      ${FULL_RESULT}
    }
  }
  ${DEPARTMENT_REPORT_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;

// ── Report writers (ADR-0024) ────────────────────────────────────────────

const WRITER_RESULT = `
  __typename
  ... on ReportWriter {
    ...ReportWriterFields
  }
  ... on ReportError {
    ...ReportErrorFields
  }
`;

export function isReportWriter(value: ReportWriterResult | null | undefined): value is ReportWriter {
  return value?.__typename === "ReportWriter";
}

/** Active writers of a period, optionally one department (staff see all, a leader their own). */
export const GET_REPORT_WRITERS: TypedDocumentNode<
  { reportWriters: ReportWriter[] },
  { periodId: string; departmentId?: string | null }
> = gql`
  query GetReportWriters($periodId: ID!, $departmentId: ID) {
    reportWriters(periodId: $periodId, departmentId: $departmentId) {
      ...ReportWriterFields
    }
  }
  ${REPORT_WRITER_FIELDS}
`;

/** The reports the caller writes on someone else's behalf, in the open period. */
export const GET_MY_WRITING_ASSIGNMENTS: TypedDocumentNode<
  { myWritingAssignments: ReportWriter[] },
  Record<string, never>
> = gql`
  query GetMyWritingAssignments {
    myWritingAssignments {
      ...ReportWriterFields
    }
  }
  ${REPORT_WRITER_FIELDS}
`;

export const GET_REPORT_WRITER_CANDIDATES: TypedDocumentNode<
  { reportWriterCandidates: WriterCandidate[] },
  { departmentId: string; search: string }
> = gql`
  query GetReportWriterCandidates($departmentId: ID!, $search: String!) {
    reportWriterCandidates(departmentId: $departmentId, search: $search) {
      id
      fullName
      memberNumber
    }
  }
`;

export const ASSIGN_REPORT_WRITER: TypedDocumentNode<
  { assignReportWriter: ReportWriterResult },
  { periodId: string; departmentId: string; memberId: string; onBehalfOfId?: string | null; forDepartment?: boolean }
> = gql`
  mutation AssignReportWriter(
    $periodId: ID!
    $departmentId: ID!
    $memberId: ID!
    $onBehalfOfId: ID
    $forDepartment: Boolean! = false
  ) {
    assignReportWriter(
      periodId: $periodId
      departmentId: $departmentId
      memberId: $memberId
      onBehalfOfId: $onBehalfOfId
      forDepartment: $forDepartment
    ) {
      ${WRITER_RESULT}
    }
  }
  ${REPORT_WRITER_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;

export const REVOKE_REPORT_WRITER: TypedDocumentNode<
  { revokeReportWriter: ReportWriterResult },
  { id: string }
> = gql`
  mutation RevokeReportWriter($id: ID!) {
    revokeReportWriter(id: $id) {
      ${WRITER_RESULT}
    }
  }
  ${REPORT_WRITER_FIELDS}
  ${REPORT_ERROR_FIELDS}
`;
