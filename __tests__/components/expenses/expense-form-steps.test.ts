import { describe, expect, it } from "vitest";

import { totalCommitted } from "@/components/expenses/expense";
import { EMPTY_EXPENSE_FORM, reachableStep, toVariables } from "@/components/expenses/expense-form-steps";
import { normalizeKenyanPhone } from "@/components/expenses/payout-channel-fields";

const filled = { ...EMPTY_EXPENSE_FORM, categoryId: "1", payee: "Jane", amount: "50", expenseDate: "2026-12-30" };

describe("reachableStep", () => {
  it("never passes a step still missing something", () => {
    expect(reachableStep(4, EMPTY_EXPENSE_FORM)).toBe(1);
    expect(reachableStep(4, { ...filled, payee: " " })).toBe(2);
    expect(reachableStep(4, { ...filled, payoutChannel: "bank" })).toBe(3);
    expect(reachableStep(4, filled)).toBe(4);
  });

  it("treats a step that makes no sense as the first or the last", () => {
    expect(reachableStep(Number.NaN, filled)).toBe(1);
    expect(reachableStep(-2, filled)).toBe(1);
    expect(reachableStep(99, filled)).toBe(4);
  });
});

describe("toVariables", () => {
  it("drops KCB details when the money has already been spent", () => {
    const v = toVariables({ ...filled, autoApprove: true, payoutChannel: "mobile_money", beneficiaryPhoneNumber: "0712345678" });
    expect(v).toMatchObject({ payoutChannel: "", beneficiaryPhoneNumber: "" });
  });

  it("sends only the details of the chosen way to pay", () => {
    const v = toVariables({ ...filled, payoutChannel: "bank", beneficiaryAccountNumber: " 123 ", beneficiaryPhoneNumber: "0712345678" });
    expect(v).toMatchObject({ payoutChannel: "bank", beneficiaryAccountNumber: "123", beneficiaryPhoneNumber: "", paymentMethod: "bank" });
  });
});

describe("normalizeKenyanPhone", () => {
  it.each(["0712 345 678", "+254712345678", "254-712-345-678", "712345678"])("%s", (typed) => {
    expect(normalizeKenyanPhone(typed)).toBe("254712345678");
  });

  it("leaves anything else for the check to refuse", () => {
    expect(normalizeKenyanPhone("0201234567")).toBe("0201234567");
  });
});

it("totalCommitted counts approved, disbursing and paid, as the fund balance does", () => {
  const amounts = ["pending", "approved", "disbursing", "paid", "rejected"].map((status) => ({ status, amount: "10.50" }));
  expect(totalCommitted(amounts)).toBe(31.5);
});
