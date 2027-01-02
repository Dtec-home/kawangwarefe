/**
 * OTP Verification Page
 * Sprint 2: Authentication & Member Dashboard
 */

"use client";
// @ts-nocheck

import { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth/auth-context";
import { resolvePostLoginRedirect, safeRedirectPath } from "@/lib/auth/post-login-redirect";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, ArrowLeft } from "lucide-react";
import { useMutation } from "@apollo/client/react";
import { REQUEST_OTP } from "@/lib/graphql/auth-mutations";

import { RESEND_SECONDS, formatKenyanPhone } from "@/lib/auth/phone-format";

function VerifyOtpContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const phoneNumber = searchParams.get("phone") || "";
  const email = searchParams.get("email") || "";
  // Only an explicit ?redirect= overrides the role-based landing page (T2.4)
  const explicitRedirect = safeRedirectPath(searchParams.get("redirect"));
  const { login } = useAuth();

  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  // S7 (US-E10): a new code is sent from here, without retyping the number.
  const [requestOtp, { loading: resending }] = useMutation<{
    requestOtp?: { success: boolean; message?: string; otpCode?: string | null };
  }>(REQUEST_OTP);
  const [waitSeconds, setWaitSeconds] = useState(RESEND_SECONDS);
  useEffect(() => {
    if (waitSeconds <= 0) return;
    const timer = setTimeout(() => setWaitSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [waitSeconds]);

  const sendNewCode = async () => {
    try {
      const { data } = await requestOtp({
        variables: phoneNumber
          ? { phoneNumber, channel: "sms" }
          : { email, channel: "email" },
      });
      const resp = data?.requestOtp;
      if (resp?.success) {
        toast.success(phoneNumber ? `A new code is on its way to ${formatKenyanPhone(phoneNumber)}.` : "A new code is on its way.");
        if (resp.otpCode) toast.success(`Code: ${resp.otpCode}`, { duration: 10000 });
        setOtp(["", "", "", "", "", ""]);
        inputRefs.current[0]?.focus?.();
        setWaitSeconds(RESEND_SECONDS);
      } else {
        toast.error(resp?.message || "We couldn't send a new code. Please try again.");
      }
    } catch {
      toast.error("We couldn't send a new code. Check your connection and try again.");
    }
  };

  useEffect(() => {
    // Redirect if neither phone nor email is provided
    if (!phoneNumber && !email) {
      router.push("/login");
    }
  }, [phoneNumber, email, router]);

  useEffect(() => {
    // Focus first input on mount
    const elem = inputRefs.current[0];
    // @ts-ignore - HTMLInputElement does have focus method
    elem?.focus?.();
  }, []);

  const handleChange = (index: number, value: string) => {
    // The phone may fill the whole code into one box (Android SMS autofill, US-E10).
    const digits = value.replace(/\D/g, "");
    if (digits.length > 1) {
      const filled = [...otp];
      digits.slice(0, 6 - index).split("").forEach((d, i) => { filled[index + i] = d; });
      setOtp(filled);
      inputRefs.current[Math.min(index + digits.length, 5)]?.focus?.();
      if (filled.every((d) => d !== "")) handleSubmit(filled.join(""));
      return;
    }
    // Only allow digits
    if (value && !/^\d$/.test(value)) {
      return;
    }

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-focus next input
    if (value && index < 5) {
      const nextElem = inputRefs.current[index + 1];
      nextElem?.focus?.();
    }

    // Auto-submit when all 6 digits are entered
    if (index === 5 && value && newOtp.every((digit) => digit !== "")) {
      handleSubmit(newOtp.join(""));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      // Focus previous input on backspace if current is empty
      const prevElem = inputRefs.current[index - 1];
      prevElem?.focus?.();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const pastedData = (e.clipboardData?.getData?.("text") || "").replaceAll(/\D/g, "");

    if (pastedData.length === 6) {
      const newOtp = pastedData.split("");
      setOtp(newOtp);
      const lastElem = inputRefs.current[5];
      lastElem?.focus?.();

      // Auto-submit pasted OTP
      handleSubmit(pastedData);
    }
  };

  const handleSubmit = async (otpCode?: string) => {
    if (isSubmitting) return;
    const code = otpCode || otp.join("");

    if (code.length !== 6) {
      toast.error("Please enter all 6 digits");
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await login(
        phoneNumber ? phoneNumber : null,
        email ? email : null,
        code
      );

      if (result.success) {
        if (result.needsPhoneLinking) {
          toast.success("Email verified! Please link your phone number.");
          sessionStorage.setItem("linking_token", result.linkingToken || "");
          sessionStorage.setItem("gated_email", email);
          router.push(
            explicitRedirect
              ? `/link-phone?redirect=${encodeURIComponent(explicitRedirect)}`
              : "/link-phone"
          );
        } else if (result.isNewMember) {
          toast.success("Identity verified! Complete your registration.");
          router.push("/register");
        } else {
          toast.success("Login successful!");
          router.push(await resolvePostLoginRedirect(explicitRedirect));
        }
      } else {
        toast.error(result.message);
        // Clear OTP on error
        setOtp(["", "", "", "", "", ""]);
        inputRefs.current[0]?.focus?.();
      }
    } catch (error) {
      console.error("Verification error:", error);
      toast.error("Verification failed. Please try again.");
      setOtp(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus?.();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-muted to-muted/60 flex items-center justify-center px-4">
      <div className="max-w-md w-full space-y-4">
        <Button
          variant="ghost"
          onClick={() => router.push("/login")}
          className="mb-4 h-10 sm:h-9"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Login
        </Button>

        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Verify Your Identity</CardTitle>
            <CardDescription>
              Enter the 6-digit code sent to{" "}
              <span className="font-semibold">{phoneNumber ? formatKenyanPhone(phoneNumber) : email}</span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSubmit();
              }}
              className="space-y-6"
            >
              <div className="space-y-2">
                <Label className="text-center block">Verification Code</Label>
                <div className="flex gap-2 justify-center" onPaste={handlePaste}>
                  {otp.map((digit, index) => (
                    <Input
                      key={`otp-${index}`}
                      ref={(el) => {
                        inputRefs.current[index] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={index === 0 ? "one-time-code" : "off"}
                      aria-label={`Digit ${index + 1} of 6`}
                      maxLength={index === 0 ? 6 : 1}
                      value={digit}
                      onChange={(e) => handleChange(index, e.currentTarget.value)}
                      onKeyDown={(e) => handleKeyDown(index, e)}
                      disabled={isSubmitting}
                      className="w-11 h-14 sm:w-12 sm:h-14 text-center text-xl sm:text-2xl font-semibold"
                    />
                  ))}
                </div>
                <p className="text-xs text-center text-muted-foreground mt-2">
                  Valid for 10 minutes
                </p>
              </div>

              <Button
                type="submit"
                className="w-full h-11 sm:h-10"
                disabled={isSubmitting || otp.some((digit) => !digit)}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  "Verify & Login"
                )}
              </Button>
            </form>

            <div className="mt-6 text-center">
              <Button
                variant="link"
                onClick={sendNewCode}
                disabled={isSubmitting || resending || waitSeconds > 0}
                className="text-sm text-muted-foreground"
              >
                {waitSeconds > 0
                  ? `Didn't get it? Send a new code in 0:${String(waitSeconds).padStart(2, "0")}`
                  : resending
                    ? "Sending a new code..."
                    : "Didn't get it? Send a new code"}
              </Button>
              <p className="mt-1 text-xs text-muted-foreground">
                Wrong number?{" "}
                <button type="button" className="underline" onClick={() => router.push("/login")}>
                  Change it
                </button>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-muted to-muted/60 flex items-center justify-center px-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6">
            <div className="flex justify-center">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          </CardContent>
        </Card>
      </div>
    }>
      <VerifyOtpContent />
    </Suspense>
  );
}
