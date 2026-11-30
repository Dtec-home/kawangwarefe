/**
 * Settings → WhatsApp (REPORTS_STATEMENT_WHATSAPP S5, ADR-0022): link the
 * church WhatsApp number by scanning a QR code, see whether it is connected,
 * and log it out or relink it. Admins only (the server refuses everyone else).
 *
 * Polls every 3 s while a QR is showing or linking is in progress, every 30 s
 * otherwise. The QR image is a login credential: it is shown, never logged.
 */

"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@apollo/client/react";
import { AlertCircle, CheckCircle2, Loader2, LogOut, QrCode, RotateCw, Smartphone, WifiOff } from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge, type StatusVariant } from "@/components/ui/status-badge";
import {
  FAST_POLL_MS,
  FAST_POLL_STATES,
  GET_WHATSAPP_SESSION,
  LOGOUT_WHATSAPP,
  RELINK_WHATSAPP,
  SLOW_POLL_MS,
  type LogoutWhatsappData,
  type RelinkWhatsappData,
  type WhatsAppSession,
  type WhatsAppSessionState,
  type WhatsappSessionData,
} from "@/lib/graphql/whatsapp-session";

export const STATE_LABELS: Record<WhatsAppSessionState, string> = {
  starting: "Starting",
  qr: "Waiting for a QR scan",
  authenticating: "Linking…",
  ready: "Connected",
  disconnected: "Disconnected",
  unreachable: "Gateway not reachable",
};

const STATE_VARIANTS: Record<WhatsAppSessionState, StatusVariant> = {
  starting: "info",
  qr: "warning",
  authenticating: "info",
  ready: "success",
  disconnected: "destructive",
  unreachable: "destructive",
};

type Confirm = "logout" | "relink" | null;

function formatSince(since: string | null): string | null {
  if (!since) return null;
  const when = new Date(since);
  if (Number.isNaN(when.getTime())) return null;
  return when.toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" });
}

/** "254700000001" → "+254 700 000 001" (display only). */
export function formatPhone(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("254")) {
    return `+254 ${digits.slice(3, 6)} ${digits.slice(6, 9)} ${digits.slice(9)}`;
  }
  return `+${digits}`;
}

function QrPanel({ session }: { session: WhatsAppSession }) {
  return (
    <div className="grid gap-6 md:grid-cols-[auto_1fr] md:items-start">
      <div className="flex size-64 items-center justify-center rounded-lg border bg-white p-2">
        {session.qrDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- a data URL; next/image adds nothing here
          <img src={session.qrDataUrl} alt="WhatsApp QR code" className="size-full object-contain [image-rendering:pixelated]" />
        ) : (
          <Loader2 className="size-8 animate-spin text-muted-foreground" aria-label="Loading the QR code" />
        )}
      </div>
      <ol className="list-decimal space-y-2 pl-5 text-sm">
        <li>Open WhatsApp on the church phone.</li>
        <li>
          Tap <strong>Settings</strong> (or the ⋮ menu) → <strong>Linked devices</strong> → <strong>Link a device</strong>.
        </li>
        <li>Point the phone at this QR code. It changes every few seconds; this page keeps it fresh.</li>
        <li>Keep this page open until it says <strong>Connected</strong>.</li>
      </ol>
    </div>
  );
}

function ReadyPanel({ session }: { session: WhatsAppSession }) {
  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      <div>
        <dt className="text-muted-foreground">Linked number</dt>
        <dd className="font-medium" data-testid="whatsapp-linked-phone">
          {formatPhone(session.phone) ?? "Unknown"}
        </dd>
      </div>
      <div>
        <dt className="text-muted-foreground">WhatsApp name</dt>
        <dd className="font-medium">{session.pushName || "—"}</dd>
      </div>
    </dl>
  );
}

export function WhatsAppSessionScreen() {
  const { data, error, loading, refetch, startPolling } = useQuery<WhatsappSessionData>(GET_WHATSAPP_SESSION, {
    fetchPolicy: "network-only",
    notifyOnNetworkStatusChange: false,
  });
  const [logout, { loading: loggingOut }] = useMutation<LogoutWhatsappData>(LOGOUT_WHATSAPP);
  const [relink, { loading: relinking }] = useMutation<RelinkWhatsappData>(RELINK_WHATSAPP);
  const [confirm, setConfirm] = useState<Confirm>(null);

  const session = data?.whatsappSession;
  const state = session?.state;

  useEffect(() => {
    startPolling(state && FAST_POLL_STATES.has(state) ? FAST_POLL_MS : SLOW_POLL_MS);
  }, [state, startPolling]);

  const run = async (action: "logout" | "relink") => {
    setConfirm(null);
    try {
      const result =
        action === "logout" ? (await logout()).data?.logoutWhatsapp : (await relink()).data?.relinkWhatsapp;
      if (result?.success) toast.success(result.message);
      else toast.error(result?.message ?? "Something went wrong. Please try again.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
    void refetch().catch(() => undefined);
  };

  const busy = loggingOut || relinking;
  const since = formatSince(session?.since ?? null);

  return (
    <div className="space-y-6">
      <PageHeader
        title="WhatsApp"
        description="Link the church WhatsApp number so totals, leaderboards and announcements reach the groups."
      />

      {loading && !data ? <Skeleton className="h-80 w-full" /> : null}

      {error && !data ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription className="flex flex-wrap items-center gap-2">
            <span>Could not load the WhatsApp status: {error.message}</span>
            <Button type="button" size="sm" variant="outline" onClick={() => void refetch().catch(() => undefined)}>
              <RotateCw className="size-4" /> Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {session ? (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2">
                <Smartphone className="size-5" /> Church WhatsApp number
              </CardTitle>
              <CardDescription>{since ? `Since ${since}` : "Status from the WhatsApp gateway."}</CardDescription>
            </div>
            <StatusBadge variant={STATE_VARIANTS[session.state]} data-testid="whatsapp-session-state">
              {STATE_LABELS[session.state]}
            </StatusBadge>
          </CardHeader>
          <CardContent className="space-y-6">
            {session.state === "qr" ? <QrPanel session={session} /> : null}
            {session.state === "ready" ? <ReadyPanel session={session} /> : null}
            {session.state === "starting" || session.state === "authenticating" ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" />
                {session.state === "starting" ? "WhatsApp is starting. A QR code appears here if a number needs linking." : "Scan received. Finishing the link…"}
              </p>
            ) : null}
            {session.state === "disconnected" ? (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>
                  WhatsApp is disconnected, so no posts go out. Press <strong>Relink</strong> to show a new QR code.
                </AlertDescription>
              </Alert>
            ) : null}
            {session.state === "unreachable" ? (
              <Alert variant="destructive">
                <WifiOff />
                <AlertDescription>
                  The WhatsApp gateway is not answering. It may be stopped or restarting; ask whoever runs the server to
                  check it. This page keeps trying.
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="flex flex-wrap gap-2">
              {session.state === "ready" ? (
                <Button type="button" variant="outline" disabled={busy} onClick={() => setConfirm("logout")}>
                  {loggingOut ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />} Log out
                </Button>
              ) : null}
              {session.state !== "unreachable" ? (
                <Button type="button" variant={session.state === "ready" ? "ghost" : "default"} disabled={busy}
                  onClick={() => setConfirm("relink")}>
                  {relinking ? <Loader2 className="size-4 animate-spin" /> : <QrCode className="size-4" />} Relink
                </Button>
              ) : null}
              {session.state === "ready" ? (
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <CheckCircle2 className="size-4 text-success" /> Posts go out from this number.
                </p>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm === "logout" ? "Log out the church WhatsApp?" : "Relink the church WhatsApp?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "logout"
                ? "No WhatsApp posts go out until someone scans a new QR code. The phone itself keeps working."
                : "The current link is removed and a new QR code appears. Posts stop until it is scanned."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => confirm && void run(confirm)}>
              {confirm === "logout" ? "Log out" : "Relink"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
