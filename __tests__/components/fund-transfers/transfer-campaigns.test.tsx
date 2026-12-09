/**
 * Transfers count on campaigns (ADR-0025, FAMILY_GIVING S2): the dialog says
 * which campaign a transfer will count towards and lets the requester pick
 * another or none; the list says where each transfer counts; campaign pages
 * list "Moved in from other funds".
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MockedProvider, type MockedResponse } from "@apollo/client/testing/react";

const { toast, role } = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
  role: { isAdmin: false, isTreasurer: true, ledDepartmentIds: [] as string[] },
}));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/lib/hooks/use-user-role", () => ({ useUserRole: () => role }));

import { FundTransfersView } from "@/components/fund-transfers/fund-transfers-view";
import { MovedInCard } from "@/components/campaigns/shared/moved-in-card";
import { transferCampaignText } from "@/lib/fund-transfers/logic";
import { REQUEST_FUND_TRANSFER } from "@/lib/graphql/fund-transfers";
import type { FundTransfer, FundTransferInput } from "@/lib/fund-transfers/types";
import { nairobiToday } from "@/lib/treasury/entry-dates";

import {
  balanceMock,
  campaignPreviewMock,
  categoriesMock,
  makeTransfer,
  purpose,
  purposesMock,
  transfersMock,
} from "./fixtures";

const TODAY = nairobiToday();
const LAND = { id: "41", title: "Land Purchase Campaign" };
const DEED = { id: "42", title: "Title Deed Drive" };

afterEach(() => {
  toast.success.mockReset();
  toast.error.mockReset();
});

function renderView(list: () => FundTransfer[], extra: MockedResponse[] = []) {
  return render(
    <MockedProvider
      mocks={[
        categoriesMock(),
        transfersMock(list),
        purposesMock("1", [purpose("7", "Camp")]),
        purposesMock("2", [purpose("8", "Roof")]),
        ...extra,
      ]}
    >
      <FundTransfersView />
    </MockedProvider>,
  );
}

async function openAndFill(sent: FundTransferInput[], expected: Partial<FundTransferInput>) {
  const input: FundTransferInput = {
    fromDepartmentId: "1", fromPurposeId: null, toDepartmentId: "2", toPurposeId: null,
    amount: "5000", transferDate: TODAY, reason: "Land", campaignId: null, noCampaign: false, ...expected,
  };
  renderView(() => [], [
    balanceMock("1", null, TODAY, "8000.00"),
    campaignPreviewMock("2", null, TODAY, LAND, [LAND, DEED]),
    {
      request: { query: REQUEST_FUND_TRANSFER, variables: { input } },
      result: () => {
        sent.push(input);
        return { data: { requestFundTransfer: makeTransfer({ canCancel: true }) } };
      },
    },
  ]);
  fireEvent.click(await screen.findByRole("button", { name: /New transfer/ }));
  const dialog = await screen.findByRole("dialog", { name: "Move money between funds" });
  await within(dialog).findAllByRole("option", { name: "Youth" });
  fireEvent.change(within(dialog).getByLabelText("From department"), { target: { value: "1" } });
  fireEvent.change(within(dialog).getByLabelText("To department"), { target: { value: "2" } });
  fireEvent.change(within(dialog).getByLabelText("Amount"), { target: { value: "5000" } });
  fireEvent.change(within(dialog).getByLabelText("Reason"), { target: { value: "Land" } });
  await waitFor(() => expect(within(dialog).getByTestId("ft-available")).toHaveTextContent("KES 8,000.00"));
  return dialog;
}

describe("the new transfer dialog", () => {
  it("says which campaign the transfer counts towards and sends no choice by default", async () => {
    const sent: FundTransferInput[] = [];
    const dialog = await openAndFill(sent, {});
    expect(await within(dialog).findByTestId("ft-campaign-preview")).toHaveTextContent(
      "Counts towards: Land Purchase Campaign",
    );
    const options = within(within(dialog).getByLabelText("Campaign")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Automatic (Land Purchase Campaign)", "Title Deed Drive", "No campaign"]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Request transfer" }));
    await waitFor(() => expect(sent).toHaveLength(1));
  });

  it("sends the campaign the requester picks", async () => {
    const sent: FundTransferInput[] = [];
    const dialog = await openAndFill(sent, { campaignId: "42" });
    await within(dialog).findByTestId("ft-campaign-preview");
    fireEvent.change(within(dialog).getByLabelText("Campaign"), { target: { value: "42" } });
    expect(within(dialog).getByTestId("ft-campaign-preview")).toHaveTextContent("Counts towards: Title Deed Drive");
    fireEvent.click(within(dialog).getByRole("button", { name: "Request transfer" }));
    await waitFor(() => expect(sent).toHaveLength(1));
  });

  it("sends no campaign when the requester says so", async () => {
    const sent: FundTransferInput[] = [];
    const dialog = await openAndFill(sent, { noCampaign: true });
    await within(dialog).findByTestId("ft-campaign-preview");
    fireEvent.change(within(dialog).getByLabelText("Campaign"), { target: { value: "none" } });
    expect(within(dialog).getByTestId("ft-campaign-preview")).toHaveTextContent(
      "This transfer won't count on any campaign.",
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Request transfer" }));
    await waitFor(() => expect(sent).toHaveLength(1));
  });
});

describe("the transfers list", () => {
  it("says where each transfer counts", async () => {
    renderView(() => [
      makeTransfer({ id: "1", status: "approved", campaign: { id: "41", title: "Land Purchase Campaign" } }),
      makeTransfer({ id: "2", status: "requested" }),
      makeTransfer({ id: "3", status: "approved", campaignChosen: true }),
    ]);
    const texts = (await screen.findAllByTestId("fund-transfer-campaign")).map((e) => e.textContent);
    expect(texts).toEqual([
      "Counts towards: Land Purchase Campaign",
      "Counts towards the destination's campaign, if any, once approved",
      "Not counted on any campaign",
    ]);
  });

  it("says nothing for a rejected or cancelled transfer", () => {
    expect(transferCampaignText({ status: "rejected" })).toBeNull();
    expect(transferCampaignText({ status: "cancelled" })).toBeNull();
  });
});

describe("Moved in from other funds", () => {
  it("lists each transfer and says nobody is credited", () => {
    render(
      <MovedInCard
        lines={[
          { id: "1", label: "From CHILDREN (Shamba)", amount: "10.00", date: "2026-11-02" },
          { id: "2", label: "From CHILDREN (Shamba)", amount: "8690.00", date: "2026-11-09" },
        ]}
      />,
    );
    const lines = screen.getAllByTestId("moved-in-line");
    expect(lines[1]).toHaveTextContent("From CHILDREN (Shamba)");
    expect(lines[1]).toHaveTextContent("KES 8,690.00");
    expect(screen.getByTestId("moved-in")).toHaveTextContent("KES 8,700.00 in all.");
    expect(screen.getByTestId("moved-in")).toHaveTextContent("no giver is credited");
  });

  it("renders nothing without transfers", () => {
    const { container } = render(<MovedInCard lines={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
