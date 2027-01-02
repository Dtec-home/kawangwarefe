/** The expense form's values, its steps, and what each step needs before the next. */

import { isValidKenyanPhone, normalizeKenyanPhone } from "./payout-channel-fields";
import type { Expense } from "./expense";

export interface ExpenseFormValues {
  categoryId: string;
  purposeId: string;
  campaignId: string;
  description: string;
  payee: string;
  amount: string;
  expenseDate: string;
  autoApprove: boolean;
  payoutChannel: string;
  beneficiaryAccountNumber: string;
  beneficiaryPhoneNumber: string;
  beneficiaryBankCode: string;
  paymentMethod: string;
  referenceNumber: string;
  attachmentUrl: string;
}

export const EMPTY_EXPENSE_FORM: ExpenseFormValues = {
  categoryId: "",
  purposeId: "none",
  campaignId: "",
  description: "",
  payee: "",
  amount: "",
  expenseDate: "",
  autoApprove: false,
  payoutChannel: "manual",
  beneficiaryAccountNumber: "",
  beneficiaryPhoneNumber: "",
  beneficiaryBankCode: "",
  paymentMethod: "cash",
  referenceNumber: "",
  attachmentUrl: "",
};

export function valuesFromExpense(e: Expense): ExpenseFormValues {
  return {
    ...EMPTY_EXPENSE_FORM,
    categoryId: e.category?.id ?? "",
    purposeId: e.purpose?.id ?? "none",
    campaignId: e.campaignId ?? "",
    description: e.description ?? "",
    payee: e.payee ?? "",
    amount: e.amount ?? "",
    expenseDate: e.expenseDate ?? "",
    payoutChannel: e.payoutChannel || "manual",
    beneficiaryAccountNumber: e.beneficiaryAccountNumber ?? "",
    beneficiaryPhoneNumber: e.beneficiaryPhoneNumber ?? "",
    beneficiaryBankCode: e.beneficiaryBankCode ?? "",
    paymentMethod: e.paymentMethod || "cash",
    referenceNumber: e.referenceNumber ?? "",
    attachmentUrl: e.attachmentUrl ?? "",
  };
}

export const EXPENSE_FORM_STEPS = ["What it is for", "Who and how much", "How to pay", "Check"] as const;
export const LAST_STEP = EXPENSE_FORM_STEPS.length;

/**
 * What is wrong on a step (1-based), keyed by the end of the field's id
 * ("amount" is the field #exp-amount). Empty when the step is complete.
 */
export function stepErrors(step: number, v: ExpenseFormValues): Record<string, string> {
  const found: Record<string, string> = {};
  if (step === 1 && !v.categoryId) found.fund = "Choose the fund";
  if (step === 2) {
    if (!v.payee.trim()) found.payee = "Enter who is to be paid";
    if (!v.amount) found.amount = "Enter an amount";
    else if (!(Number(v.amount) > 0)) found.amount = "Enter an amount above 0";
    if (!v.expenseDate) found.date = "Enter the expense date";
  }
  if (step === 3) {
    if (!v.autoApprove && v.payoutChannel === "bank" && !v.beneficiaryAccountNumber.trim()) {
      found["beneficiary-account"] = "Enter the account number to pay";
    }
    if (
      !v.autoApprove &&
      v.payoutChannel === "mobile_money" &&
      !isValidKenyanPhone(normalizeKenyanPhone(v.beneficiaryPhoneNumber))
    ) {
      found["beneficiary-phone"] = "Enter a Kenyan mobile number, starting 07, 01 or 254";
    }
    if (v.attachmentUrl.trim() && !/^https?:\/\/\S+$/i.test(v.attachmentUrl.trim())) {
      found.attachment = "Enter a full link, starting https://";
    }
  }
  return found;
}

/** The step to show: the one asked for, but never past a step still missing something. */
export function reachableStep(asked: number, v: ExpenseFormValues): number {
  const wanted = Number.isInteger(asked) ? Math.min(Math.max(asked, 1), LAST_STEP) : 1;
  for (let step = 1; step < wanted; step += 1) {
    if (Object.keys(stepErrors(step, v)).length > 0) return step;
  }
  return wanted;
}

/** The fields both createExpense and updateExpense take. */
export function toVariables(v: ExpenseFormValues) {
  // Money recorded as already spent is never sent by KCB.
  const channel = v.autoApprove ? "manual" : v.payoutChannel;
  return {
    amount: Number(v.amount).toFixed(2),
    expenseDate: v.expenseDate,
    payee: v.payee.trim(),
    description: v.description.trim(),
    // The form only asks for a method when a person pays; KCB's is known.
    paymentMethod: channel === "bank" ? "bank" : channel === "mobile_money" ? "mpesa" : v.paymentMethod,
    referenceNumber: v.referenceNumber.trim(),
    purposeId: v.purposeId === "none" ? null : v.purposeId,
    attachmentUrl: v.attachmentUrl.trim(),
    payoutChannel: channel === "manual" ? "" : channel,
    beneficiaryAccountNumber: channel === "bank" ? v.beneficiaryAccountNumber.trim() : "",
    beneficiaryPhoneNumber: channel === "mobile_money" ? normalizeKenyanPhone(v.beneficiaryPhoneNumber) : "",
    beneficiaryBankCode: channel === "bank" ? v.beneficiaryBankCode.trim() : "",
    // "" takes an expense off its campaign.
    campaignId: v.campaignId,
  };
}
