/**
 * The expense form, one short screen at a time: what it is for, who and how
 * much, how to pay, then a check before sending. Used to request a new expense
 * and to edit one still waiting for approval.
 *
 * The step is in the address (?step=2), so the phone's Back button goes back a
 * step instead of throwing the form away.
 */

"use client";

import { useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@apollo/client/react";
import { toast } from "sonner";

import { ExpenseCampaignSelect } from "@/components/campaigns/expense-select/expense-campaign-select";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldError, fieldErrorProps } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CREATE_EXPENSE, UPDATE_EXPENSE } from "@/lib/graphql/expenses";
import { GET_CONTRIBUTION_CATEGORIES, GET_DEPARTMENT_PURPOSES } from "@/lib/graphql/queries";
import { useUserRole } from "@/lib/hooks/use-user-role";
import { cn } from "@/lib/utils";
import { formatExpenseDate, formatKes, paymentMethodLabel, PAYMENT_METHODS, type Expense, type ExpenseMutationResult } from "./expense";
import {
  EMPTY_EXPENSE_FORM,
  EXPENSE_FORM_STEPS,
  LAST_STEP,
  reachableStep,
  stepErrors,
  toVariables,
  valuesFromExpense,
  type ExpenseFormValues,
} from "./expense-form-steps";
import { DetailRows } from "./detail-rows";
import { PayoutChannelFields, normalizeKenyanPhone } from "./payout-channel-fields";

interface Named {
  id: string;
  name: string;
}

export function ExpenseForm({ expense }: { expense?: Expense }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isStaff } = useUserRole();

  const [values, setValues] = useState<ExpenseFormValues>(() => (expense ? valuesFromExpense(expense) : EMPTY_EXPENSE_FORM));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const step = reachableStep(Number(searchParams.get("step") ?? 1), values);

  const set = (change: Partial<ExpenseFormValues>, field?: string) => {
    setValues((prev) => ({ ...prev, ...change }));
    if (field) setErrors((prev) => ({ ...prev, [field]: "" }));
  };

  const { data: categoriesData } = useQuery<{ contributionCategories: Named[] }>(GET_CONTRIBUTION_CATEGORIES, { skip: !!expense });
  const categories = categoriesData?.contributionCategories ?? [];
  const { data: purposesData } = useQuery<{ departmentPurposes: Named[] }>(GET_DEPARTMENT_PURPOSES, {
    variables: { categoryId: values.categoryId, isActive: true },
    skip: !values.categoryId,
  });
  const purposes = purposesData?.departmentPurposes ?? [];

  const [createExpense, { loading: creating }] = useMutation<{ createExpense: ExpenseMutationResult }>(CREATE_EXPENSE);
  const [updateExpense, { loading: updating }] = useMutation<{ updateExpense: ExpenseMutationResult }>(UPDATE_EXPENSE);
  const saving = creating || updating;

  const goTo = (next: number) => {
    router.push(`${pathname}?step=${next}`);
    window.scrollTo({ top: 0 });
  };

  const save = async () => {
    try {
      const variables = toVariables(values);
      const result = expense
        ? (await updateExpense({ variables: { id: expense.id, ...variables } })).data?.updateExpense
        : (
            await createExpense({
              variables: {
                categoryId: values.categoryId,
                autoApprove: isStaff && values.autoApprove,
                ...variables,
                campaignId: variables.campaignId || null,
              },
            })
          ).data?.createExpense;
      if (!result?.success) {
        toast.error(result?.message || "We couldn't save this expense");
        return;
      }
      toast.success(result.message || "Saved");
      const id = expense?.id ?? result.expense?.id;
      router.replace(id ? `/admin/expenses/${id}` : "/admin/expenses");
    } catch {
      toast.error("We couldn't save this expense. Check the expenses list before trying again.");
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (step === LAST_STEP) {
      void save();
      return;
    }
    const found = stepErrors(step, values);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) document.getElementById(`exp-${first}`)?.focus();
    else goTo(step + 1);
  };

  const fundName = expense?.category?.name ?? categories.find((c) => c.id === values.categoryId)?.name ?? "—";
  const payTo =
    values.payoutChannel === "bank"
      ? `KCB to account ${values.beneficiaryAccountNumber}${values.beneficiaryBankCode ? ` (bank code ${values.beneficiaryBankCode})` : ""}`
      : `KCB to mobile ${normalizeKenyanPhone(values.beneficiaryPhoneNumber)}`;
  const recording = isStaff && values.autoApprove;
  const saveLabel = expense ? "Save Changes" : recording ? "Record Expense" : "Submit Request";

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full max-w-xl space-y-4">
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Step {step} of {LAST_STEP}: <span className="font-medium text-foreground">{EXPENSE_FORM_STEPS[step - 1]}</span>
        </p>
        <div className="flex gap-1.5" aria-hidden="true">
          {EXPENSE_FORM_STEPS.map((name, i) => (
            <span key={name} className={cn("h-1.5 flex-1 rounded-full", i < step ? "bg-primary" : "bg-muted")} />
          ))}
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4">
          {step === 1 && (
            <>
              <div className="space-y-2">
                <Label htmlFor="exp-fund">Fund *</Label>
                {expense ? (
                  <>
                    <Input id="exp-fund" value={fundName} disabled readOnly />
                    <p className="text-xs text-muted-foreground">The fund cannot be changed. Cancel this request and make a new one instead.</p>
                  </>
                ) : (
                  <Select value={values.categoryId} onValueChange={(v) => set({ categoryId: v, purposeId: "none", campaignId: "" }, "fund")}>
                    <SelectTrigger id="exp-fund" className="w-full" {...fieldErrorProps("exp-fund-error", errors.fund)}>
                      <SelectValue placeholder="Select fund" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                <FieldError id="exp-fund-error" message={errors.fund} />
              </div>

              {purposes.length > 0 && (
                <div className="space-y-2">
                  <Label htmlFor="exp-purpose">Purpose (optional)</Label>
                  <Select value={values.purposeId} onValueChange={(v) => set({ purposeId: v })}>
                    <SelectTrigger id="exp-purpose" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No specific purpose</SelectItem>
                      {purposes.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <ExpenseCampaignSelect categoryId={values.categoryId} value={values.campaignId} onChange={(v) => set({ campaignId: v })} />

              <div className="space-y-2">
                <Label htmlFor="exp-description">Description</Label>
                <Textarea
                  id="exp-description"
                  placeholder="What is this expense for?"
                  value={values.description}
                  onChange={(e) => set({ description: e.target.value })}
                  rows={3}
                />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="space-y-2">
                <Label htmlFor="exp-payee">Payee *</Label>
                <Input
                  id="exp-payee"
                  placeholder="Who is to be paid"
                  value={values.payee}
                  onChange={(e) => set({ payee: e.target.value }, "payee")}
                  {...fieldErrorProps("exp-payee-error", errors.payee)}
                />
                <FieldError id="exp-payee-error" message={errors.payee} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="exp-amount">Amount (KES) *</Label>
                  <Input
                    id="exp-amount"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={values.amount}
                    onChange={(e) => set({ amount: e.target.value }, "amount")}
                    {...fieldErrorProps("exp-amount-error", errors.amount)}
                  />
                  <FieldError id="exp-amount-error" message={errors.amount} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="exp-date">Expense Date *</Label>
                  <Input
                    id="exp-date"
                    type="date"
                    value={values.expenseDate}
                    onChange={(e) => set({ expenseDate: e.target.value }, "date")}
                    {...fieldErrorProps("exp-date-error", errors.date)}
                  />
                  <FieldError id="exp-date-error" message={errors.date} />
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              {isStaff && !expense && (
                <div className="flex items-start gap-3 rounded-md border border-border bg-muted/40 p-3">
                  <Checkbox
                    id="exp-auto-approve"
                    checked={values.autoApprove}
                    onCheckedChange={(v) => set({ autoApprove: v === true })}
                    className="mt-0.5"
                  />
                  <div className="space-y-0.5">
                    <Label htmlFor="exp-auto-approve" className="cursor-pointer">This money has already been spent</Label>
                    <p className="text-xs text-muted-foreground">
                      It is recorded as approved and taken off the fund&apos;s balance now, with no second approval.
                    </p>
                  </div>
                </div>
              )}

              {!values.autoApprove && (
                <PayoutChannelFields
                  idPrefix="exp"
                  payoutChannel={values.payoutChannel}
                  setPayoutChannel={(v) => set({ payoutChannel: v })}
                  beneficiaryAccountNumber={values.beneficiaryAccountNumber}
                  setBeneficiaryAccountNumber={(v) => set({ beneficiaryAccountNumber: v }, "beneficiary-account")}
                  beneficiaryPhoneNumber={values.beneficiaryPhoneNumber}
                  setBeneficiaryPhoneNumber={(v) => set({ beneficiaryPhoneNumber: v }, "beneficiary-phone")}
                  beneficiaryBankCode={values.beneficiaryBankCode}
                  setBeneficiaryBankCode={(v) => set({ beneficiaryBankCode: v })}
                  errors={{ account: errors["beneficiary-account"], phone: errors["beneficiary-phone"] }}
                />
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                {(values.autoApprove || values.payoutChannel === "manual") && (
                  <div className="space-y-2">
                    <Label htmlFor="exp-method">Payment Method</Label>
                    <Select value={values.paymentMethod} onValueChange={(v) => set({ paymentMethod: v })}>
                      <SelectTrigger id="exp-method" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {PAYMENT_METHODS.map((m) => (
                          <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="exp-ref">Reference Number</Label>
                  <Input
                    id="exp-ref"
                    placeholder="M-Pesa code or cheque no."
                    value={values.referenceNumber}
                    onChange={(e) => set({ referenceNumber: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="exp-attachment">Link to receipt or voucher (optional)</Label>
                <Input
                  id="exp-attachment"
                  type="url"
                  placeholder="https://..."
                  value={values.attachmentUrl}
                  onChange={(e) => set({ attachmentUrl: e.target.value }, "attachment")}
                  {...fieldErrorProps("exp-attachment-error", errors.attachment)}
                />
                <FieldError id="exp-attachment-error" message={errors.attachment} />
              </div>
            </>
          )}

          {step === LAST_STEP && (
            <>
              <DetailRows
                rows={[
                  ["Fund", fundName],
                  ["Purpose", purposes.find((p) => p.id === values.purposeId)?.name],
                  ["Description", values.description.trim()],
                  ["Payee", values.payee],
                  ["Amount", formatKes(values.amount)],
                  ["Date", formatExpenseDate(values.expenseDate)],
                  ["Pay by", !values.autoApprove && values.payoutChannel !== "manual" ? payTo : paymentMethodLabel(values.paymentMethod)],
                  ["Reference", values.referenceNumber.trim()],
                ]}
              />
              <p className="text-sm text-muted-foreground">
                {recording
                  ? "This is taken off the fund's balance as soon as you record it."
                  : "A treasurer or admin other than the person asking must approve this. It is taken off the fund's balance once approved."}
              </p>
            </>
          )}
        </CardContent>
      </Card>

      <div className="flex gap-3">
        <Button
          type="button"
          variant="outline"
          size="mobile"
          className="flex-1 sm:flex-none"
          disabled={saving}
          onClick={() => (step === 1 ? router.push(expense ? `/admin/expenses/${expense.id}` : "/admin/expenses") : goTo(step - 1))}
        >
          {step === 1 ? "Cancel" : "Back"}
        </Button>
        <Button
          type="submit"
          size="mobile"
          className="flex-1 sm:ml-auto sm:flex-none"
          disabled={saving}
          // A double-click on Next must not also send the form from the last step.
          onClick={(e) => { if (e.detail > 1) e.preventDefault(); }}
        >
          {step < LAST_STEP ? "Next" : saving ? "Saving..." : saveLabel}
        </Button>
      </div>
    </form>
  );
}
