"use client";

/** For the auditor: completed giving by church members, other givers and people not checked yet. */

import { useState } from "react";
import { useQuery } from "@apollo/client/react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GIVING_BY_CHURCH_MEMBERSHIP } from "@/lib/graphql/church-roll";

const kes = (value: string) =>
  Number(value).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function GivingByMembership() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { data, error } = useQuery(GIVING_BY_CHURCH_MEMBERSHIP, {
    variables: { dateFrom: from || null, dateTo: to || null },
    fetchPolicy: "cache-and-network",
  });
  const lines = data?.givingByChurchMembership ?? [];

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:max-w-md sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="roll-giving-from">From</Label>
          <Input id="roll-giving-from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="roll-giving-to">To</Label>
          <Input id="roll-giving-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">{error.message}</p>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left">
              <tr>
                <th className="p-2">Givers</th>
                <th className="p-2 text-right">People</th>
                <th className="p-2 text-right">Gifts</th>
                <th className="p-2 text-right">KES</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.key} className="border-t">
                  <td className="p-2">{line.label}</td>
                  <td className="p-2 text-right tabular-nums">{line.key === "no_name" ? "–" : line.people}</td>
                  <td className="p-2 text-right tabular-nums">{line.gifts}</td>
                  <td className="p-2 text-right tabular-nums">{kes(line.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-sm text-muted-foreground">
        &quot;Not checked&quot; means nobody has confirmed either way. It does not mean they are not members.
      </p>
    </div>
  );
}
