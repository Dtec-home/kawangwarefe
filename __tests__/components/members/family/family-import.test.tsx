/**
 * Families screen (ADR-0026, D-C11/D-C12): read the list, review rows, apply,
 * undo; approve second-parent requests; a parent asks for the other parent.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MockedProvider, type MockedResponse } from "@apollo/client/testing/react";

const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("sonner", () => ({ toast }));

import { FamilyImportWorkspace } from "@/components/members/family/family-import-workspace";
import { ImportRowDialog } from "@/components/members/family/import-row-dialog";
import { ParentRequests } from "@/components/members/family/parent-requests";
import { MyChildrenParents } from "@/components/members/family/my-children-parents";
import { MemberFamilyDialog } from "@/components/members/family/member-family-dialog";
import {
  APPLY_FAMILY_IMPORT,
  DECIDE_PARENT_LINK_REQUEST,
  MY_FAMILY,
  PARENT_LINK_REQUESTS,
  REQUEST_SECOND_PARENT,
  RESOLVE_FAMILY_IMPORT_ROW,
  UNDO_FAMILY_IMPORT,
  UNLINK_PARENT,
  UPLOAD_FAMILY_LIST,
} from "@/lib/graphql/family";

import { batch, batchMock, batchesMock, familyMock, person, row } from "./fixtures";

afterEach(() => {
  toast.success.mockReset();
  toast.error.mockReset();
});

const ready = row("1");
const several = row("2", {
  entryNo: 2,
  parentName: "Alice Wanjiku",
  childName: "Joy",
  state: "review",
  parentStatus: "several",
  parent: null,
  parentCandidates: [
    { member_id: 21, member_number: "000021", name: "Alice Wanjiku", gifts: 9, children: 0 },
    { member_id: 22, member_number: "000022", name: "Alice Wanjiku", gifts: 0, children: 0 },
  ],
  newChildName: "Joy Wanjiku",
  childFlagged: true,
  note: "One name only: the surname was taken from the parent. Check it.",
});
const waiting = row("3", {
  entryNo: 3,
  parentName: "Daniel Kamau",
  childName: "Ian Kamau",
  state: "waiting",
  parentStatus: "none",
  parent: null,
  parentCandidates: [],
  newChildName: "Ian Kamau",
});

function renderWorkspace(mocks: MockedResponse[]) {
  return render(
    <MockedProvider mocks={mocks}>
      <FamilyImportWorkspace />
    </MockedProvider>,
  );
}

describe("FamilyImportWorkspace", () => {
  it("reads a pasted list and shows every row with its match", async () => {
    const uploaded = batch([ready, several, waiting]);
    renderWorkspace([
      batchesMock([]),
      {
        request: { query: UPLOAD_FAMILY_LIST, variables: { text: "1. Rose Atieno\n.Tom Otieno", sourceName: "Family list" } },
        result: {
          data: {
            uploadFamilyList: {
              success: true,
              message: "3 children read; nothing is linked until you apply",
              batch: (({ rows: _r, ...b }) => b)(uploaded),
            },
          },
        },
      },
      batchesMock([uploaded]),
      batchMock(uploaded, 3),
    ]);

    fireEvent.change(screen.getByLabelText("Or paste the list"), { target: { value: "1. Rose Atieno\n.Tom Otieno" } });
    fireEvent.click(screen.getByRole("button", { name: "Read the list" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("3 children read; nothing is linked until you apply"));
    const rows = await screen.findAllByTestId("family-import-row");
    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getByText("Exact match: Rose Atieno")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Several matches")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Waiting")).toBeInTheDocument();
    expect(screen.getByTestId("family-import-summary")).toHaveTextContent("3 children · 1 ready · 1 need review · 1 waiting");
    expect(screen.getByRole("button", { name: "Apply 1 ready" })).toBeEnabled();
  });

  it("shows the server's message when the list cannot be read", async () => {
    renderWorkspace([
      batchesMock([]),
      {
        request: { query: UPLOAD_FAMILY_LIST, variables: { text: "hello", sourceName: "Family list" } },
        result: { data: { uploadFamilyList: { success: false, message: 'No parents with children were found.', batch: null } } },
      },
    ]);
    fireEvent.change(screen.getByLabelText("Or paste the list"), { target: { value: "hello" } });
    fireEvent.click(screen.getByRole("button", { name: "Read the list" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No parents with children were found.");
  });

  it("filters rows by state", async () => {
    const b = batch([ready, several, waiting]);
    renderWorkspace([batchesMock([b]), batchMock(b)]);
    fireEvent.click(await screen.findByRole("tab", { name: "Needs review (1)" }));
    const rows = screen.getAllByTestId("family-import-row");
    expect(rows).toHaveLength(1);
    expect(within(rows[0]).getByText("Alice Wanjiku")).toBeInTheDocument();
  });

  it("applies the ready rows", async () => {
    const before = batch([ready, waiting]);
    const after = batch([{ ...ready, state: "applied", appliedAt: "2026-12-06T09:00:00Z" }, waiting], { status: "applied" });
    renderWorkspace([
      batchesMock([before]),
      batchMock(before),
      {
        request: { query: APPLY_FAMILY_IMPORT, variables: { batchId: "5" } },
        result: { data: { applyFamilyImport: { success: true, message: "Applied: 1 linked, 1 children added", batch: (({ rows: _r, ...x }) => x)(after) } } },
      },
      batchMock(after),
    ]);
    fireEvent.click(await screen.findByRole("button", { name: "Apply 1 ready" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Applied: 1 linked, 1 children added"));
    expect(await screen.findByRole("button", { name: "Undo import" })).toBeInTheDocument();
  });

  it("undoes an applied import after confirming", async () => {
    const applied = batch([{ ...ready, state: "applied", appliedAt: "2026-12-06T09:00:00Z" }], { status: "applied" });
    const undone = { ...applied, status: "undone" as const };
    renderWorkspace([
      batchesMock([applied]),
      batchMock(applied),
      {
        request: { query: UNDO_FAMILY_IMPORT, variables: { batchId: "5" } },
        result: { data: { undoFamilyImport: { success: true, message: "Undone: 1 links removed", batch: (({ rows: _r, ...x }) => x)(undone) } } },
      },
      batchMock(undone),
    ]);
    fireEvent.click(await screen.findByRole("button", { name: "Undo import" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Undo import" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Undone: 1 links removed"));
  });
});

describe("ImportRowDialog", () => {
  function renderDialog(r = several, mocks: MockedResponse[] = []) {
    const onSaved = vi.fn();
    render(
      <MockedProvider mocks={mocks}>
        <ImportRowDialog row={r} onClose={vi.fn()} onSaved={onSaved} />
      </MockedProvider>,
    );
    return { onSaved };
  }

  it("lists the candidate parents with their gifts and picks one", async () => {
    const { onSaved } = renderDialog(several, [
      {
        request: { query: RESOLVE_FAMILY_IMPORT_ROW, variables: { rowId: "2", action: "pick_parent", memberId: "22" } },
        result: { data: { resolveFamilyImportRow: { success: true, message: "Saved", row: { ...several, parentStatus: "confirmed", parent: person("22", "Alice Wanjiku") } } } },
      },
    ]);
    const list = screen.getByRole("list", { name: "Parent candidates" });
    expect(within(list).getByText("9 gifts · 0 children linked")).toBeInTheDocument();
    fireEvent.click(within(list).getAllByRole("button", { name: "Choose" })[1]);
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
  });

  it("shows the one-name note and confirms the proposed child", async () => {
    const { onSaved } = renderDialog(several, [
      {
        request: { query: RESOLVE_FAMILY_IMPORT_ROW, variables: { rowId: "2", action: "confirm_child" } },
        result: { data: { resolveFamilyImportRow: { success: true, message: "Saved", row: { ...several, childStatus: "confirmed", childFlagged: false } } } },
      },
    ]);
    expect(screen.getByText(/surname was taken from the parent/)).toBeInTheDocument();
    expect(screen.getByLabelText("Last name", { selector: "#import-child-last" })).toHaveValue("Wanjiku");
    fireEvent.click(screen.getByRole("button", { name: "Confirm child" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
  });

  it("adds a waiting parent with a typed phone, and shows a refusal", async () => {
    const vars = { rowId: "3", action: "create_parent", firstName: "Daniel", lastName: "Kamau", phone: "0712345678" };
    renderDialog(waiting, [
      {
        request: { query: RESOLVE_FAMILY_IMPORT_ROW, variables: vars },
        result: { data: { resolveFamilyImportRow: { success: false, message: "That phone number already belongs to a member: pick that member instead.", row: null } } },
      },
    ]);
    expect(screen.getByLabelText("First name", { selector: "#import-parent-first" })).toHaveValue("Daniel");
    fireEvent.change(screen.getByLabelText("Phone number"), { target: { value: "0712345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Add as a new member on apply" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("already belongs to a member");
  });
});

describe("ParentRequests", () => {
  it("approves a parent's request", async () => {
    const request = {
      id: "8",
      relationship: "father",
      status: "pending",
      createdAt: "2026-12-06T08:00:00Z",
      child: person("30", "Kevin Mutua", { isMinor: true }),
      parent: person("31", "John Mutua"),
      requestedBy: person("32", "Mary Mutua"),
    };
    render(
      <MockedProvider
        mocks={[
          { request: { query: PARENT_LINK_REQUESTS }, result: { data: { parentLinkRequests: [request] } } },
          {
            request: { query: DECIDE_PARENT_LINK_REQUEST, variables: { id: "8", approve: true } },
            result: { data: { decideParentLinkRequest: { success: true, message: "Approved" } } },
          },
          { request: { query: PARENT_LINK_REQUESTS }, result: { data: { parentLinkRequests: [] } } },
        ]}
      >
        <ParentRequests />
      </MockedProvider>,
    );
    expect(await screen.findByText(/asks to add/)).toHaveTextContent("Mary Mutua asks to add John Mutua (#000031) as father of Kevin Mutua");
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Parent added"));
    expect(await screen.findByText("No requests waiting.")).toBeInTheDocument();
  });
});

describe("MyChildrenParents", () => {
  const kevin = { ...person("30", "Kevin Mutua", { isMinor: true }), parentNames: ["Mary Mutua"] };
  const amy = { ...person("33", "Amy Mutua", { isMinor: true }), parentNames: ["Mary Mutua", "John Mutua"] };

  it("shows each child's parents and asks for the missing one", async () => {
    render(
      <MockedProvider
        mocks={[
          { request: { query: MY_FAMILY }, result: { data: { myFamily: { children: [kevin, amy] } } } },
          {
            request: { query: REQUEST_SECOND_PARENT, variables: { childId: "30", memberNumber: "000031", relationship: "father" } },
            result: { data: { requestSecondParent: { success: true, message: "Asked to add John Mutua as a parent. An admin will approve it." } } },
          },
        ]}
      >
        <MyChildrenParents />
      </MockedProvider>,
    );
    expect(await screen.findByText("Parents: Mary Mutua and John Mutua")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Add the other parent" })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Add the other parent" }));
    fireEvent.change(screen.getByLabelText("Their member number"), { target: { value: "000031" } });
    fireEvent.change(screen.getByLabelText("They are the child's"), { target: { value: "father" } });
    fireEvent.click(screen.getByRole("button", { name: "Send request" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("An admin will approve it")));
  });

  it("shows nothing for a member with no children", async () => {
    const { container } = render(
      <MockedProvider mocks={[{ request: { query: MY_FAMILY }, result: { data: { myFamily: { children: [] } } } }]}>
        <MyChildrenParents />
      </MockedProvider>,
    );
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});

describe("MemberFamilyDialog", () => {
  it("lists both parents, marks the contact parent and removes one", async () => {
    const mary = person("40", "Mary Mutua", { isContactParent: true });
    const john = person("41", "John Mutua");
    render(
      <MockedProvider
        mocks={[
          familyMock("30", [mary, john], []),
          {
            request: { query: UNLINK_PARENT, variables: { childId: "30", parentId: "41" } },
            result: { data: { unlinkParent: { success: true, message: "John Mutua is no longer a parent of Kevin Mutua" } } },
          },
          familyMock("30", [mary], []),
        ]}
      >
        <MemberFamilyDialog open onOpenChange={vi.fn()} memberId="30" memberName="Kevin Mutua" />
      </MockedProvider>,
    );
    const parents = await screen.findByRole("region", { name: "Parents" });
    expect(within(parents).getByText("#000040 · contact parent")).toBeInTheDocument();
    fireEvent.click(within(parents).getByRole("button", { name: "Remove John Mutua as a parent" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("John Mutua is no longer a parent of Kevin Mutua"));
    await waitFor(() => expect(within(screen.getByRole("region", { name: "Parents" })).queryByText("John Mutua")).toBeNull());
  });
});
