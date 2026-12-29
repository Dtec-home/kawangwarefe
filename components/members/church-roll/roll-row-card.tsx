"use client";

/** One person on the clerk's list, who we think it is, and the choices left. */

import { useState } from "react";
import { useMutation } from "@apollo/client/react";
import { toast } from "sonner";

import { PersonSearch } from "@/components/members/church-roll/person-search";
import { Button } from "@/components/ui/button";
import { StatusBadge, type StatusVariant } from "@/components/ui/status-badge";
import { RESOLVE_CHURCH_ROLL_ROW, ROLL_MATCH_LABEL, type RollRow, type RollRowState } from "@/lib/graphql/church-roll";

export const ROLL_STATE_LABEL: Record<RollRowState, string> = {
  ready: "Ready",
  review: "Needs a decision",
  applied: "Applied",
  skipped: "Left out",
};

const VARIANT: Record<RollRowState, StatusVariant> = {
  ready: "info",
  review: "warning",
  applied: "success",
  skipped: "neutral",
};

function outcome(row: RollRow): string {
  if (row.person) return `${row.person.fullName} #${row.person.memberNumber}`;
  if (row.decision === "create") return "Will be added as a new person";
  return ROLL_MATCH_LABEL[row.match] ?? row.match;
}

export function RollRowCard({ row, editable, onSaved }: { row: RollRow; editable: boolean; onSaved: () => void }) {
  const [resolve, { loading }] = useMutation(RESOLVE_CHURCH_ROLL_ROW);
  const [searching, setSearching] = useState(false);

  const act = async (action: string, memberId?: string) => {
    try {
      const { data } = await resolve({ variables: { rowId: row.id, action, ...(memberId ? { memberId } : {}) } });
      const result = data?.resolveChurchRollRow;
      if (!result?.success) {
        toast.error(result?.message ?? "Could not save");
        return;
      }
      setSearching(false);
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    }
  };

  const details = [
    ...row.phones.map((p) => `+${p}`),
    row.rollNumber && `Roll ${row.rollNumber}`,
    row.rollStatus !== "active" && row.rollStatus.charAt(0).toUpperCase() + row.rollStatus.slice(1),
  ].filter(Boolean);

  return (
    <li className="space-y-3 rounded-md border p-3 text-sm" data-testid="church-roll-row">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium">{row.name}</p>
          <p className="text-muted-foreground">
            Row {row.lineNo}
            {details.length > 0 && ` · ${details.join(" · ")}`}
          </p>
        </div>
        <StatusBadge variant={VARIANT[row.state]}>{ROLL_STATE_LABEL[row.state]}</StatusBadge>
      </div>
      <p>{outcome(row)}</p>
      {row.note && <p className="text-muted-foreground">{row.note}</p>}

      {editable && row.state === "review" && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {row.candidates.map((c) => (
              <Button
                key={c.member_id}
                size="sm"
                variant="outline"
                className="h-auto whitespace-normal text-left"
                disabled={loading}
                onClick={() => act("link", String(c.member_id))}
              >
                It is {c.name} #{c.member_number} ({c.why.toLowerCase()})
              </Button>
            ))}
            <Button size="sm" variant="outline" disabled={loading} onClick={() => act("create")}>
              Add as a new person
            </Button>
            <Button size="sm" variant="ghost" disabled={loading} onClick={() => setSearching(!searching)}>
              It is someone else
            </Button>
            <Button size="sm" variant="ghost" disabled={loading} onClick={() => act("skip")}>
              Leave out
            </Button>
          </div>
          {searching && (
            <PersonSearch id={`roll-pick-${row.id}`} label="Find the person" onPick={(p) => act("link", p.id)} />
          )}
        </div>
      )}
      {editable && (row.state === "ready" || row.state === "skipped") && (
        <Button size="sm" variant="ghost" disabled={loading} onClick={() => act("reset")}>
          Change
        </Button>
      )}
    </li>
  );
}
