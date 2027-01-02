/**
 * How an expense is paid out through KCB: nothing, a bank account or a mobile
 * number, with the details each one needs. Used by the expense form.
 */

"use client";

import { FieldError, fieldErrorProps } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/** Electronic payout channel via KCB Buni. "manual" = no electronic payout,
 * recorded via the existing payment-method field only — mapped to an empty
 * string at the GraphQL boundary (Radix Select forbids an empty item value,
 * since "" is reserved to mean "clear the selection"). */
export const PAYOUT_CHANNELS = [
  { value: "manual", label: "Manual (you pay it yourself)" },
  { value: "bank", label: "Bank transfer" },
  { value: "mobile_money", label: "Mobile money" },
];

/** "0712 345 678", "+254712345678" and "712345678" all become 254712345678. Anything else is only trimmed. */
export function normalizeKenyanPhone(phone: string): string {
  const match = /^(?:\+?254|0)?([17]\d{8})$/.exec(phone.replace(/[\s-]/g, ""));
  return match ? `254${match[1]}` : phone.trim();
}

/** 254XXXXXXXXX format, matching the phone format used elsewhere in the app. */
export function isValidKenyanPhone(phone: string): boolean {
  return /^254\d{9}$/.test(phone.trim());
}

export function PayoutChannelFields({
  idPrefix,
  payoutChannel,
  setPayoutChannel,
  beneficiaryAccountNumber,
  setBeneficiaryAccountNumber,
  beneficiaryPhoneNumber,
  setBeneficiaryPhoneNumber,
  beneficiaryBankCode,
  setBeneficiaryBankCode,
  errors = {},
}: {
  idPrefix: string;
  payoutChannel: string;
  setPayoutChannel: (v: string) => void;
  beneficiaryAccountNumber: string;
  setBeneficiaryAccountNumber: (v: string) => void;
  beneficiaryPhoneNumber: string;
  setBeneficiaryPhoneNumber: (v: string) => void;
  beneficiaryBankCode: string;
  setBeneficiaryBankCode: (v: string) => void;
  errors?: { account?: string; phone?: string };
}) {
  return (
    <div className="space-y-4 rounded-md border border-border p-3">
      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-payout-channel`}>Payout channel</Label>
        <Select value={payoutChannel} onValueChange={setPayoutChannel}>
          <SelectTrigger id={`${idPrefix}-payout-channel`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAYOUT_CHANNELS.map((c) => (
              <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          KCB sends bank transfers and mobile money once the expense is approved.
        </p>
      </div>

      {payoutChannel === "bank" && (
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor={`${idPrefix}-beneficiary-account`}>Beneficiary account number *</Label>
            <Input
              id={`${idPrefix}-beneficiary-account`}
              placeholder="e.g. 1234567890"
              value={beneficiaryAccountNumber}
              inputMode="numeric"
              onChange={(e) => setBeneficiaryAccountNumber(e.target.value)}
              {...fieldErrorProps(`${idPrefix}-beneficiary-account-error`, errors.account)}
            />
            <FieldError id={`${idPrefix}-beneficiary-account-error`} message={errors.account} />
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${idPrefix}-beneficiary-bank-code`}>Bank code (leave blank if KCB)</Label>
            <Input
              id={`${idPrefix}-beneficiary-bank-code`}
              placeholder="e.g. 01"
              value={beneficiaryBankCode}
              onChange={(e) => setBeneficiaryBankCode(e.target.value)}
            />
          </div>
        </div>
      )}

      {payoutChannel === "mobile_money" && (
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-beneficiary-phone`}>Beneficiary phone number *</Label>
          <Input
            id={`${idPrefix}-beneficiary-phone`}
            type="tel"
            inputMode="tel"
            placeholder="07XX XXX XXX"
            value={beneficiaryPhoneNumber}
            onChange={(e) => setBeneficiaryPhoneNumber(e.target.value)}
            {...fieldErrorProps(`${idPrefix}-beneficiary-phone-error`, errors.phone)}
          />
          <FieldError id={`${idPrefix}-beneficiary-phone-error`} message={errors.phone} />
        </div>
      )}
    </div>
  );
}
