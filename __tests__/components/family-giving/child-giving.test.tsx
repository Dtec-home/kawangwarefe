/**
 * Giving for children (ADR-0026 S4, ADR-0027 KIDS code): the split rule on the
 * client, the "For my children" panel, the children's code switch and
 * "Children paid for", the contributions-list chip and the re-split dialog.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MockedProvider, type MockedResponse } from "@apollo/client/testing/react";

const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("sonner", () => ({ toast }));

import { ChildSplitPanel } from "@/components/family-giving/child-split-panel";
import { ForChildrenChip, resplitTargetOf } from "@/components/family-giving/for-children-chip";
import { PurposeChildrenControls, childrenPaidForCsv } from "@/components/family-giving/purpose-children-controls";
import { ResplitDialog } from "@/components/family-giving/resplit-dialog";
import {
  CHILDREN_PAID_FOR,
  CHILD_SPLIT_PREVIEW,
  RESPLIT_CONTRIBUTION,
  SET_KIDS_CODE,
  type ChildPaidRow,
} from "@/lib/graphql/child-giving";
import { childSplitInput, childSplitProblem, equalShares, type ChildSplit } from "@/lib/family-giving/split";

afterEach(() => {
  toast.success.mockReset();
  toast.error.mockReset();
});

const child = (childId: string, firstName: string, amount = "0") => ({
  __typename: "ChildShareType",
  childId,
  firstName,
  fullName: `${firstName} Otieno`,
  amount,
});

const target = { purposeId: "7", categoryId: null, campaignId: null };

const previewMock = (amount: string, parentId: string | null = null, vars = target, kidsCodeOn = true): MockedResponse => ({
  request: { query: CHILD_SPLIT_PREVIEW, variables: { ...vars, amount, parentId } },
  result: {
    data: {
      childSplitPreview: {
        __typename: "ChildSplitPreviewType",
        applies: kidsCodeOn,
        givesForChildren: kidsCodeOn,
        kidsCodeOn,
        kidsCode: kidsCodeOn ? "CHILD-TSHIRT-KIDS" : "",
        shares: [child("1", "Tom", "34"), child("2", "Amy", "33"), child("3", "Ben", "33")],
        children: [child("2", "Amy"), child("3", "Ben"), child("1", "Tom")],
      },
    },
  },
});

describe("split rule", () => {
  it("shares whole shillings, leftover to the eldest first", () => {
    expect(equalShares(100, ["1", "2", "3"])).toEqual({ 1: "34", 2: "33", 3: "33" });
    expect(equalShares(0, ["1"])).toEqual({});
  });

  it("sends nothing for the giver's own gift, forChildren for the equal split, or the typed amounts", () => {
    expect(childSplitInput(undefined)).toEqual({});
    expect(childSplitInput({ mode: "myself", amounts: {} })).toEqual({});
    expect(childSplitInput({ mode: "equal", amounts: {} })).toEqual({ forChildren: true });
    expect(childSplitInput({ mode: "custom", amounts: { 1: "200", 2: "", 3: "100" } })).toEqual({
      childAllocations: [
        { childId: "1", amount: "200" },
        { childId: "3", amount: "100" },
      ],
    });
  });

  it("says when typed amounts don't add up", () => {
    const split: ChildSplit = { mode: "custom", amounts: { 1: "200" } };
    expect(childSplitProblem(split, "300")).toMatch(/add up to KES 200, not KES 300/);
    expect(childSplitProblem(split, "200")).toBeNull();
    expect(childSplitProblem({ mode: "custom", amounts: {} }, "200")).toMatch(/at least one child/);
  });
});

describe("ChildSplitPanel", () => {
  it("starts as the giver's own gift and shows the Pay Bill children's code", async () => {
    const onChange = vi.fn();
    render(
      <MockedProvider mocks={[previewMock("100")]}>
        <ChildSplitPanel purposeId="7" amount="100" value={undefined} onChange={onChange} />
      </MockedProvider>
    );
    expect(await screen.findByText("This gift is recorded as your own.")).toBeInTheDocument();
    expect(screen.getByLabelText("For myself")).toBeChecked();
    expect(screen.getByTestId("kids-code-hint")).toHaveTextContent("CHILD-TSHIRT-KIDS");
    fireEvent.click(screen.getByLabelText("For my children, equally"));
    expect(onChange).toHaveBeenCalledWith({ mode: "equal", amounts: {} });
  });

  it("shows the equal split and switches to typed amounts prefilled equally", async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <MockedProvider mocks={[previewMock("100"), previewMock("100")]}>
        <ChildSplitPanel purposeId="7" amount="100" value={{ mode: "equal", amounts: {} }} onChange={onChange} />
      </MockedProvider>
    );
    expect(await screen.findByText(/Tom KES 34.00 · Amy KES 33.00 · Ben KES 33.00/)).toBeInTheDocument();
    expect(screen.getByText("For my children")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Choose amounts"));
    expect(onChange).toHaveBeenCalledWith({ mode: "custom", amounts: { 1: "34", 2: "33", 3: "33" } });

    rerender(
      <MockedProvider mocks={[previewMock("100"), previewMock("100")]}>
        <ChildSplitPanel
          purposeId="7"
          amount="100"
          value={{ mode: "custom", amounts: { 1: "50" } }}
          onChange={onChange}
        />
      </MockedProvider>
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("add up to KES 50, not KES 100");
    fireEvent.change(screen.getByLabelText("Amy Otieno"), { target: { value: "5x0" } });
    expect(onChange).toHaveBeenLastCalledWith({ mode: "custom", amounts: { 1: "50", 2: "50" } });
  });

  it("asks for a campaign without a purpose (the Land Purchase children's day)", async () => {
    const campaign = { purposeId: null, categoryId: "4", campaignId: "1" };
    render(
      <MockedProvider mocks={[previewMock("1000", null, campaign)]}>
        <ChildSplitPanel categoryId="4" campaignId="1" amount="1000" value={undefined} onChange={vi.fn()} />
      </MockedProvider>
    );
    expect(await screen.findByTestId("child-split-panel")).toBeInTheDocument();
  });

  it("renders nothing where the children's code is off", async () => {
    const { container } = render(
      <MockedProvider mocks={[previewMock("100", null, target, false)]}>
        <ChildSplitPanel purposeId="7" amount="100" value={undefined} onChange={vi.fn()} />
      </MockedProvider>
    );
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing when the giver has no children", async () => {
    const none: MockedResponse = {
      request: { query: CHILD_SPLIT_PREVIEW, variables: { ...target, amount: "100", parentId: null } },
      result: {
        data: {
          childSplitPreview: {
            __typename: "ChildSplitPreviewType",
            applies: false,
            givesForChildren: true,
            kidsCodeOn: true,
            kidsCode: "CHILD-TSHIRT-KIDS",
            shares: [],
            children: [],
          },
        },
      },
    };
    const { container } = render(
      <MockedProvider mocks={[none]}>
        <ChildSplitPanel purposeId="7" amount="100" value={undefined} onChange={vi.fn()} />
      </MockedProvider>
    );
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });
});

const paidRows: ChildPaidRow[] = [
  {
    childId: "1",
    childName: "Tom Otieno",
    memberNumber: "000101",
    parentNames: ["Grace Otieno", "Ian Otieno"],
    total: "300",
    gifts: 2,
    lastGivenAt: "2026-12-05T10:00:00+03:00",
  },
];

describe("PurposeChildrenControls", () => {
  it("turns the children's code on", async () => {
    const onChanged = vi.fn();
    const mocks: MockedResponse[] = [
      {
        request: { query: SET_KIDS_CODE, variables: { target: "PURPOSE", id: "7", on: true } },
        result: {
          data: {
            setKidsCode: {
              __typename: "ChildGivingResult",
              success: true,
              message: "T-shirts: parents can give for their children with CHILD-TSHIRT-KIDS",
              code: null,
              kidsCode: "CHILD-TSHIRT-KIDS",
            },
          },
        },
      },
    ];
    render(
      <MockedProvider mocks={mocks}>
        <PurposeChildrenControls purposeId="7" purposeName="T-shirts" kidsCodeOn={false} canSwitch onChanged={onChanged} />
      </MockedProvider>
    );
    expect(screen.getByText("Off: every gift here is the giver's own.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch", { name: /Children's code: T-shirts/ }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith("T-shirts: parents can give for their children with CHILD-TSHIRT-KIDS");
  });

  it("shows the code when it is on", () => {
    render(
      <MockedProvider mocks={[]}>
        <PurposeChildrenControls purposeId="7" purposeName="T-shirts" kidsCodeOn kidsCode="CHILD-TSHIRT-KIDS" canSwitch />
      </MockedProvider>
    );
    expect(screen.getByTestId("kids-code-value")).toHaveTextContent("CHILD-TSHIRT-KIDS");
  });

  it("lists the children paid for", async () => {
    render(
      <MockedProvider
        mocks={[
          {
            request: { query: CHILDREN_PAID_FOR, variables: { purposeId: "7" } },
            result: { data: { childrenPaidFor: paidRows.map((r) => ({ __typename: "ChildPaidRowType", ...r })) } },
          },
        ]}
      >
        <PurposeChildrenControls purposeId="7" purposeName="T-shirts" kidsCodeOn canSwitch />
      </MockedProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: /Children paid for/ }));
    expect(await screen.findByText("Tom Otieno")).toBeInTheDocument();
    expect(screen.getByText("Grace Otieno, Ian Otieno")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Download CSV/ })).toBeInTheDocument();
  });

  it("is read-only for those who may not switch it", () => {
    render(
      <MockedProvider mocks={[]}>
        <PurposeChildrenControls purposeId="7" purposeName="T-shirts" kidsCodeOn={false} canSwitch={false} />
      </MockedProvider>
    );
    expect(screen.getByRole("switch")).toBeDisabled();
  });

  it("writes the CSV with parents joined", () => {
    expect(childrenPaidForCsv(paidRows)).toBe(
      "Child,Member number,Parents,Total (KES),Gifts,Last gift\nTom Otieno,000101,Grace Otieno; Ian Otieno,300,2,2026-12-05"
    );
  });
});

const lines = [
  {
    amount: "150",
    status: "completed",
    contributionGroupId: "g-1",
    purposeId: "7",
    purposeName: "T-shirts",
    paidBy: { id: "9", fullName: "Grace Otieno" },
    member: { fullName: "Tom Otieno" },
  },
  {
    amount: "150",
    status: "completed",
    contributionGroupId: "g-1",
    purposeId: "7",
    purposeName: "T-shirts",
    paidBy: { id: "9", fullName: "Grace Otieno" },
    member: { fullName: "Amy Otieno" },
  },
];

describe("contributions list", () => {
  it("shows who the gift was for and who paid", () => {
    render(<ForChildrenChip lines={lines} />);
    expect(screen.getByTestId("for-children-chip")).toHaveTextContent("for Amy, Tom · paid by Grace Otieno");
  });

  it("offers a re-split only for a payment paid for children", () => {
    expect(resplitTargetOf({ contributions: lines })).toEqual({
      groupId: "g-1",
      purposeId: "7",
      categoryId: null,
      purposeName: "T-shirts",
      payerId: "9",
      payerName: "Grace Otieno",
      amount: "300",
    });
    expect(resplitTargetOf({ contributions: [{ ...lines[0], paidBy: null }] })).toBeNull();
  });

  it("offers a re-split for lines given to a department as a whole", () => {
    const dept = lines.map((l) => ({ ...l, purposeId: null, purposeName: null, category: { id: "4", name: "Land" } }));
    expect(resplitTargetOf({ contributions: dept })).toMatchObject({
      purposeId: null,
      categoryId: "4",
      purposeName: "Land",
      amount: "300",
    });
  });

  it("re-splits back to the payer with a reason", async () => {
    const onDone = vi.fn();
    const mocks: MockedResponse[] = [
      previewMock("300", "9"),
      previewMock("300", "9"),
      previewMock("300", "9"),
      {
        request: {
          query: RESPLIT_CONTRIBUTION,
          variables: { groupId: "g-1", purposeId: "7", allocations: null, forMyself: true, reason: "Her own gift" },
        },
        result: {
          data: {
            resplitContribution: { __typename: "ChildGivingResult", success: true, message: "Split changed: 1 line(s).", code: null },
          },
        },
      },
    ];
    render(
      <MockedProvider mocks={mocks}>
        <ResplitDialog target={resplitTargetOf({ contributions: lines })!} onClose={vi.fn()} onDone={onDone} />
      </MockedProvider>
    );
    fireEvent.click(await screen.findByLabelText("For the giver"));
    fireEvent.click(screen.getByRole("button", { name: "Save split" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Say why");
    fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Her own gift" } });
    fireEvent.click(screen.getByRole("button", { name: "Save split" }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith("Split changed: 1 line(s).");
  });
});
