/** Invented families for the family components (ADR-0026). */
import type { MockedResponse } from "@apollo/client/testing/react";

import {
  FAMILY_IMPORT_BATCH,
  FAMILY_IMPORT_BATCHES,
  MEMBER_FAMILY,
  type FamilyImportBatchWithRows,
  type FamilyImportRow,
  type FamilyMember,
} from "@/lib/graphql/family";

export function person(id: string, fullName: string, extra: Partial<FamilyMember> = {}): FamilyMember {
  const [firstName, ...rest] = fullName.split(" ");
  return {
    id,
    firstName,
    lastName: rest.join(" "),
    fullName,
    memberNumber: id.padStart(6, "0"),
    isMinor: false,
    dateOfBirth: null,
    isContactParent: false,
    ...extra,
  };
}

export function row(id: string, extra: Partial<FamilyImportRow> = {}): FamilyImportRow {
  return {
    id,
    entryNo: 1,
    parentName: "Rose Atieno",
    childName: "Tom Otieno",
    state: "ready",
    parentStatus: "exact",
    parentCandidates: [{ member_id: 10, member_number: "000010", name: "Rose Atieno", gifts: 4, children: 1 }],
    parent: person("10", "Rose Atieno"),
    newParentName: null,
    newParentPhone: null,
    childStatus: "new",
    childCandidates: [],
    child: null,
    newChildName: "Tom Otieno",
    childFlagged: false,
    duplicateOfId: null,
    note: "",
    appliedAt: null,
    ...extra,
  };
}

export function batch(rows: FamilyImportRow[], extra: Partial<FamilyImportBatchWithRows> = {}): FamilyImportBatchWithRows {
  const count = (s: string) => rows.filter((r) => r.state === s).length;
  return {
    id: "5",
    sourceName: "children.txt",
    status: "review",
    createdAt: "2026-12-06T08:00:00Z",
    appliedAt: null,
    uploadedBy: "Admin",
    counts: {
      total: rows.length,
      ready: count("ready"),
      review: count("review"),
      waiting: count("waiting"),
      applied: count("applied"),
      duplicate: count("duplicate"),
      skipped: count("skipped"),
    },
    rows,
    ...extra,
  };
}

export function batchesMock(list: FamilyImportBatchWithRows[]): MockedResponse {
  return {
    request: { query: FAMILY_IMPORT_BATCHES },
    result: { data: { familyImportBatches: list.map(({ rows: _rows, ...b }) => ({ __typename: "FamilyImportBatchType", ...b })) } },
    maxUsageCount: 10,
  };
}

export function batchMock(b: FamilyImportBatchWithRows, maxUsageCount = 1): MockedResponse {
  return { request: { query: FAMILY_IMPORT_BATCH, variables: { id: b.id } }, result: { data: { familyImportBatch: b } }, maxUsageCount };
}

export function familyMock(memberId: string, parents: FamilyMember[], children: FamilyMember[], maxUsageCount = 1): MockedResponse {
  return {
    request: { query: MEMBER_FAMILY, variables: { memberId } },
    result: { data: { memberFamily: { member: person(memberId, "Kevin Mutua", { isMinor: true }), parents, children } } },
    maxUsageCount,
  };
}
