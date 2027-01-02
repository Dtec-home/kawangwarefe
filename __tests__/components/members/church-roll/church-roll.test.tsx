/** The church roll: read the list, settle unclear rows, apply; marks, giving split, receipt switch. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MockedProvider, type MockedResponse } from "@apollo/client/testing/react";

const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("sonner", () => ({ toast }));

import { ChurchRollWorkspace, toBase64 } from "@/components/members/church-roll/church-roll-workspace";
import { GivingByMembership } from "@/components/members/church-roll/giving-by-membership";
import { LookedUpReceiptsSwitch } from "@/components/members/church-roll/looked-up-receipts-switch";
import { MarkOnePerson } from "@/components/members/church-roll/mark-one-person";
import {
  APPLY_CHURCH_ROLL,
  CHURCH_ROLL_BATCH,
  CHURCH_ROLL_BATCHES,
  CHURCH_ROLL_PEOPLE,
  GIVER_MESSAGE_SETTINGS,
  GIVING_BY_CHURCH_MEMBERSHIP,
  LEAVE_OUT_NEW_PEOPLE,
  RESOLVE_CHURCH_ROLL_ROW,
  SET_CHURCH_MEMBERSHIP,
  SET_RECEIPTS_TO_LOOKED_UP,
  UPLOAD_CHURCH_ROLL,
  type RollPerson,
  type RollRow,
} from "@/lib/graphql/church-roll";

// jsdom's File cannot be read the way browsers read it.
const read = (blob: Blob, how: "readAsText" | "readAsArrayBuffer") =>
  new Promise<string | ArrayBuffer>((done) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result!);
    reader[how](blob);
  });
File.prototype.text ??= function () { return read(this, "readAsText") as Promise<string>; };
File.prototype.arrayBuffer ??= function () { return read(this, "readAsArrayBuffer") as Promise<ArrayBuffer>; };

afterEach(() => {
  toast.success.mockReset();
  toast.error.mockReset();
});

const mary: RollPerson = {
  id: "10", fullName: "Mary Wanjiku", memberNumber: "000010", churchMembership: "unchecked", churchRollNumber: "",
};

function row(extra: Partial<RollRow> = {}): RollRow {
  return {
    id: "1", lineNo: 2, name: "Mary Wanjiku", phones: ["254722000001"], rollNumber: "R1", rollStatus: "active",
    match: "agrees", decision: "link", state: "ready", candidates: [], person: mary, note: "", ...extra,
  };
}

const unclear = row({
  id: "2", lineNo: 3, name: "Ann Kamau", match: "phone_only", decision: "pending", state: "review", person: null,
  candidates: [{ member_id: 20, member_number: "000020", name: "John Kamau", why: "Same phone" }],
});

const summary = { id: "5", sourceName: "roll.csv", status: "review" as const, createdAt: "2026-12-29T05:00:00Z" };

function batch(rows: RollRow[], status: "review" | "applied" = "review") {
  const count = (s: string) => rows.filter((r) => r.state === s).length;
  return {
    ...summary, status, rows,
    counts: {
      total: rows.length, ready: count("ready"), review: count("review"), applied: count("applied"),
      skipped: count("skipped"), new: rows.filter((r) => r.decision === "create").length,
    },
  };
}

const batches = (list: unknown[]): MockedResponse => ({
  request: { query: CHURCH_ROLL_BATCHES }, result: { data: { churchRollBatches: list } },
});
const oneBatch = (b: ReturnType<typeof batch>): MockedResponse => ({
  request: { query: CHURCH_ROLL_BATCH, variables: { id: "5" } }, result: { data: { churchRollBatch: b } },
});
const show = (ui: React.ReactElement, mocks: MockedResponse[]) =>
  render(<MockedProvider mocks={mocks}>{ui}</MockedProvider>);

describe("ChurchRollWorkspace", () => {
  it("uploads a CSV and shows the rows that need a decision first", async () => {
    show(<ChurchRollWorkspace />, [
      batches([]),
      {
        request: {
          query: UPLOAD_CHURCH_ROLL,
          variables: { content: "Full name\nMary Wanjiku", fileType: "csv", sourceName: "roll.csv" },
        },
        result: { data: { uploadChurchRoll: { success: true, message: "2 people read.", batch: summary } } },
      },
      batches([summary]),
      oneBatch(batch([row(), unclear])),
    ]);
    const file = new File(["Full name\nMary Wanjiku"], "roll.csv", { type: "text/csv" });
    fireEvent.change(screen.getByLabelText(/clerk's list/), { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Read the list" }));

    const rows = await screen.findAllByTestId("church-roll-row");
    expect(rows).toHaveLength(1);
    expect(within(rows[0]).getByText("Same phone, different name")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Apply 1 people" })).toBeDisabled();
  });

  it("says why a list was refused", async () => {
    show(<ChurchRollWorkspace />, [
      batches([]),
      {
        request: { query: UPLOAD_CHURCH_ROLL, variables: { content: "x", fileType: "csv", sourceName: "x.csv" } },
        result: { data: { uploadChurchRoll: { success: false, message: "The list is empty.", batch: null } } },
      },
    ]);
    fireEvent.change(screen.getByLabelText(/clerk's list/), { target: { files: [new File(["x"], "x.csv")] } });
    fireEvent.click(screen.getByRole("button", { name: "Read the list" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The list is empty.");
  });

  it("settles a row, then applies after confirming", async () => {
    const settled = row({ id: "2", name: "Ann Kamau", decision: "create", state: "ready", person: null, match: "new" });
    show(<ChurchRollWorkspace />, [
      batches([summary]),
      oneBatch(batch([unclear])),
      {
        request: { query: RESOLVE_CHURCH_ROLL_ROW, variables: { rowId: "2", action: "create" } },
        result: { data: { resolveChurchRollRow: { success: true, message: "Saved" } } },
      },
      oneBatch(batch([settled])),
      {
        request: { query: APPLY_CHURCH_ROLL, variables: { batchId: "5" } },
        result: { data: { applyChurchRoll: { success: true, message: "Applied: 1 marked as church members" } } },
      },
      oneBatch(batch([{ ...settled, state: "applied", person: mary }], "applied")),
      batches([{ ...summary, status: "applied" }]),
    ]);
    fireEvent.click(await screen.findByRole("button", { name: "Add as a new person" }));
    expect(await screen.findByText("Will be added as a new person")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Apply 1 people" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Applied: 1 marked as church members"));
    expect(await screen.findByRole("button", { name: "Undo this list" })).toBeInTheDocument();
  });

  it("leaves out everyone not found in one step", async () => {
    const added = row({ id: "3", name: "Asha Mohamed", decision: "create", match: "new", person: null });
    show(<ChurchRollWorkspace />, [
      batches([summary]),
      oneBatch(batch([row(), added])),
      {
        request: { query: LEAVE_OUT_NEW_PEOPLE, variables: { batchId: "5" } },
        result: { data: { leaveOutNewChurchRollPeople: { success: true, message: "Saved: 1 people left out" } } },
      },
      oneBatch(batch([row(), { ...added, decision: "skip", state: "skipped" }])),
      batches([summary]),
    ]);
    fireEvent.click(await screen.findByRole("button", { name: "Leave all 1 out" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Saved: 1 people left out"));
    expect(await screen.findByText(/1 ready \(0 new\)/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Leave all/ })).not.toBeInTheDocument();
  });

  it("encodes a large Excel file without running out of stack", async () => {
    const bytes = new Uint8Array(300_000).fill(65);
    expect(await toBase64(new File([bytes], "roll.xlsx"))).toBe(btoa("A".repeat(300_000)));
  });
});

describe("MarkOnePerson", () => {
  it("marks the person who was picked", async () => {
    show(<MarkOnePerson />, [
      { request: { query: CHURCH_ROLL_PEOPLE, variables: { search: "Mary" } },
        result: { data: { churchRollPeople: [mary] } } },
      { request: { query: SET_CHURCH_MEMBERSHIP, variables: { memberId: "10", membership: "member" } },
        result: { data: { setChurchMembership: { success: true, message: "Saved",
          person: { ...mary, churchMembership: "member" } } } } },
    ]);
    fireEvent.change(screen.getByLabelText("Find a person"), { target: { value: "Mary" } });
    fireEvent.click(await screen.findByRole("button", { name: /Mary Wanjiku/ }));
    fireEvent.click(screen.getByRole("button", { name: "Church member" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Church member" })).toHaveAttribute("aria-pressed", "true"));
  });
});

describe("GivingByMembership", () => {
  it("shows each group and no people count for unnamed cash", async () => {
    show(<GivingByMembership />, [{
      request: { query: GIVING_BY_CHURCH_MEMBERSHIP, variables: { dateFrom: null, dateTo: null } },
      result: { data: { givingByChurchMembership: [
        { key: "member", label: "Church members", people: 3, gifts: 9, total: "12500.00" },
        { key: "no_name", label: "No giver recorded", people: 0, gifts: 4, total: "800.00" },
      ] } },
    }]);
    expect(await screen.findByRole("row", { name: "Church members 3 9 12,500.00" })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: "No giver recorded – 4 800.00" })).toBeInTheDocument();
  });
});

describe("LookedUpReceiptsSwitch", () => {
  it("is off until it is switched on", async () => {
    const state = (on: boolean): MockedResponse => ({
      request: { query: GIVER_MESSAGE_SETTINGS },
      result: { data: { giverMessageSettings: { receiptsToLookedUpNumbers: on, lookedUpPeople: 213 } } },
    });
    show(<LookedUpReceiptsSwitch />, [
      state(false),
      { request: { query: SET_RECEIPTS_TO_LOOKED_UP, variables: { enabled: true } },
        result: { data: { setReceiptsToLookedUpNumbers: { success: true, message: "On",
          settings: { receiptsToLookedUpNumbers: true, lookedUpPeople: 213 } } } } },
      state(true),
    ]);
    await screen.findByText(/213 people/);
    const toggle = screen.getByRole("switch");
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    await waitFor(() => expect(screen.getByRole("switch")).toBeChecked());
  });
});
