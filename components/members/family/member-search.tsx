"use client";

/** Find a member by name or number and pick one (family links, import review). */

import { useEffect, useState } from "react";
import { useLazyQuery } from "@apollo/client/react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FAMILY_MEMBER_SEARCH } from "@/lib/graphql/family";

export interface PickedMember {
  id: string;
  fullName: string;
  memberNumber: string;
}

export function MemberSearch({
  id,
  label,
  onPick,
  excludeIds = [],
}: {
  id: string;
  label: string;
  onPick: (member: PickedMember) => void;
  excludeIds?: string[];
}) {
  const [term, setTerm] = useState("");
  const [search, { data, loading }] = useLazyQuery(FAMILY_MEMBER_SEARCH, { fetchPolicy: "network-only" });

  useEffect(() => {
    const text = term.trim();
    if (text.length < 2) return;
    const timer = setTimeout(() => void search({ variables: { search: text } }), 250);
    return () => clearTimeout(timer);
  }, [term, search]);

  const items = term.trim().length < 2 ? [] : (data?.membersList.items ?? []).filter((m) => !excludeIds.includes(m.id));

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={term}
        placeholder="Type a name or member number"
        onChange={(e) => setTerm(e.target.value)}
        autoComplete="off"
      />
      {term.trim().length >= 2 && (
        <ul className="max-h-48 overflow-y-auto rounded-md border divide-y" aria-label={`${label} results`}>
          {loading && items.length === 0 && <li className="p-2 text-sm text-muted-foreground">Searching…</li>}
          {!loading && items.length === 0 && <li className="p-2 text-sm text-muted-foreground">No member found</li>}
          {items.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className="w-full p-2 text-left text-sm hover:bg-muted focus:bg-muted focus:outline-none"
                onClick={() => {
                  onPick(m);
                  setTerm("");
                }}
              >
                {m.fullName} <span className="text-muted-foreground">#{m.memberNumber}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
