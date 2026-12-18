"use client";

/**
 * "Could you tell us why?" (UI revamp S3, US-C4): asked when someone goes
 * from the new look back to classic. Three tick boxes and a comment, all
 * optional; "Skip" switches without sending anything. Closing the dialog
 * (Escape, ×) keeps the new look. Feedback is stored without names in the
 * counts admins see (D12).
 */

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { UiFeedbackReason } from "@/lib/ui-look/graphql";

export const SWITCH_BACK_REASONS: { value: UiFeedbackReason; label: string }[] = [
  { value: "cant_find", label: "I couldn't find a page" },
  { value: "slower", label: "It is slower for my work" },
  { value: "prefer_old", label: "I prefer the old look" },
];

export const COMMENT_LIMIT = 1000;

export interface SwitchBackAnswer {
  reasons: UiFeedbackReason[];
  comment: string;
}

export function SwitchBackDialog({
  open,
  busy,
  onSend,
  onSkip,
  onCancel,
}: {
  open: boolean;
  busy: boolean;
  onSend: (answer: SwitchBackAnswer) => void;
  onSkip: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onCancel()}>
      <DialogContent>
        {/* Remounted each time, so the boxes start empty. */}
        {open && <SwitchBackForm busy={busy} onSend={onSend} onSkip={onSkip} />}
      </DialogContent>
    </Dialog>
  );
}

function SwitchBackForm({
  busy,
  onSend,
  onSkip,
}: {
  busy: boolean;
  onSend: (answer: SwitchBackAnswer) => void;
  onSkip: () => void;
}) {
  const [reasons, setReasons] = useState<UiFeedbackReason[]>([]);
  const [comment, setComment] = useState("");
  const nothing = reasons.length === 0 && comment.trim() === "";

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSend({ reasons, comment: comment.trim() });
      }}
      className="grid gap-4"
    >
      <DialogHeader>
        <DialogTitle>Could you tell us why?</DialogTitle>
        <DialogDescription>
          You are going back to the classic look. Your answer helps us improve the new one. It is optional, and
          admins only see counts, never names.
        </DialogDescription>
      </DialogHeader>
      <fieldset className="grid gap-3">
        <legend className="sr-only">Reasons</legend>
        {SWITCH_BACK_REASONS.map((reason) => (
          <div key={reason.value} className="flex items-center gap-2">
            <Checkbox
              id={`switch-back-${reason.value}`}
              checked={reasons.includes(reason.value)}
              onCheckedChange={(checked) =>
                setReasons((list) =>
                  checked ? [...list, reason.value] : list.filter((value) => value !== reason.value),
                )
              }
            />
            <Label htmlFor={`switch-back-${reason.value}`} className="font-normal">
              {reason.label}
            </Label>
          </div>
        ))}
      </fieldset>
      <div className="grid gap-1.5">
        <Label htmlFor="switch-back-comment">Anything else? (optional)</Label>
        <Textarea
          id="switch-back-comment"
          value={comment}
          maxLength={COMMENT_LIMIT}
          onChange={(event) => setComment(event.target.value)}
          rows={3}
        />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onSkip} disabled={busy}>
          Skip
        </Button>
        <Button type="submit" disabled={busy || nothing}>
          {busy ? "Switching…" : "Send and switch"}
        </Button>
      </DialogFooter>
    </form>
  );
}
