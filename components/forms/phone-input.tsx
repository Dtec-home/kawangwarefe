/**
 * Phone Input Component
 * Following DRY: Reusable phone input with Kenyan format validation
 */

"use client";

import React from "react";
import { UseFormRegister, FieldError } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PHONE_PLACEHOLDER_9 } from "@/lib/phone/placeholders";

interface PhoneInputProps {
  label?: string;
  name: string;
  register: UseFormRegister<any>;
  error?: FieldError;
  placeholder?: string;
  required?: boolean;
}

export function PhoneInput({
  label = "Phone Number",
  name,
  register,
  error,
  placeholder = PHONE_PLACEHOLDER_9,
  required = true,
}: PhoneInputProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ml-1">*</span>}
      </Label>
      <div className="relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">
          +254
        </div>
        <Input
          id={name}
          type="tel"
          placeholder={placeholder}
          // No maxLength: it would cut a pasted "0711222333" before the 0 is
          // dropped below; onChange keeps the value to 9 digits instead.
          inputMode="numeric"
          className={`pl-16 ${error ? "border-destructive" : ""}`}
          {...register(name, {
            onChange: (e) => {
              // Only allow digits
              let value = e.target.value.replace(/\D/g, "");

              // A full number pasted with its country code (+254 / 254…)
              if (value.startsWith("254") && value.length > 9) {
                value = value.substring(3);
              }

              // If starts with 0, remove it
              if (value.startsWith("0")) {
                value = value.substring(1);
              }

              // Limit to 9 digits
              e.target.value = value.substring(0, 9);
            }
          })}
        />
      </div>
      {error && (
        <p className="text-sm text-destructive">{error.message}</p>
      )}
      <p className="text-sm text-muted-foreground">
        Type your own 9-digit M-Pesa number, starting with 7 or 1.
      </p>
    </div>
  );
}