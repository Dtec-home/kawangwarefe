"use client";

/** Find anyone in the system by name or member number. Shows no phone and no money. */

import { useEffect, useState } from "react";
import { useLazyQuery } from "@apollo/client/react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CHURCH_ROLL_PEOPLE, MEMBERSHIP_LABEL, type RollPerson } from "@/lib/graphql/church-roll";

export function PersonSearch({
  id,
  label,
  onPick,
}: {
  id: string;
  label: string;
  onPick: (person: RollPerson) => void;
}) {
  const [term, setTerm] = useState("");
  const [search, { data, loading }] = useLazyQuery(CHURCH_ROLL_PEOPLE, { fetchPolicy: "network-only" });
  const long = term.trim().length >= 2;

  useEffect(() => {
    if (!long) return;
    const timer = setTimeout(() => void search({ variables: { search: term.trim() } }), 250);
    return () => clearTimeout(timer);
  }, [long, term, search]);

  const people = long ? (data?.churchRollPeople ?? []) : [];
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={term}
        placeholder="Type a name or member number"
        autoComplete="off"
        onChange={(e) => setTerm(e.target.value)}
      />
      {long && (
        <ul className="max-h-48 divide-y overflow-y-auto rounded-md border" aria-label={`${label} results`}>
          {people.length === 0 && (
            <li className="p-2 text-sm text-muted-foreground">{loading ? "Searching…" : "Nobody found"}</li>
          )}
          {people.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="w-full p-2 text-left text-sm hover:bg-muted focus:bg-muted focus:outline-none"
                onClick={() => {
                  setTerm("");
                  onPick(p);
                }}
              >
                {p.fullName} <span className="text-muted-foreground">#{p.memberNumber}</span>
                <span className="block text-xs text-muted-foreground">{MEMBERSHIP_LABEL[p.churchMembership]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
