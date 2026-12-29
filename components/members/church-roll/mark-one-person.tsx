"use client";

/** Correct one person's mark by hand. */

import { useState } from "react";
import { useMutation } from "@apollo/client/react";
import { toast } from "sonner";

import { PersonSearch } from "@/components/members/church-roll/person-search";
import { Button } from "@/components/ui/button";
import {
  MEMBERSHIP_LABEL,
  SET_CHURCH_MEMBERSHIP,
  type ChurchMembership,
  type RollPerson,
} from "@/lib/graphql/church-roll";

export function MarkOnePerson({ onChanged }: { onChanged?: () => void }) {
  const [person, setPerson] = useState<RollPerson | null>(null);
  const [save, { loading }] = useMutation(SET_CHURCH_MEMBERSHIP);

  const mark = async (membership: ChurchMembership) => {
    if (!person) return;
    try {
      const { data } = await save({ variables: { memberId: person.id, membership } });
      const result = data?.setChurchMembership;
      if (!result?.success) {
        toast.error(result?.message ?? "Could not save");
        return;
      }
      toast.success(`${person.fullName}: ${MEMBERSHIP_LABEL[membership]}`);
      setPerson(result.person);
      onChanged?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    }
  };

  return (
    <div className="space-y-3">
      <PersonSearch id="church-roll-person" label="Find a person" onPick={setPerson} />
      {person && (
        <div className="space-y-2 rounded-md border p-3 text-sm">
          <p className="font-medium">
            {person.fullName} #{person.memberNumber}
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={`Mark ${person.fullName}`}>
            {(Object.keys(MEMBERSHIP_LABEL) as ChurchMembership[]).map((value) => (
              <Button
                key={value}
                size="sm"
                aria-pressed={person.churchMembership === value}
                variant={person.churchMembership === value ? "default" : "outline"}
                disabled={loading}
                onClick={() => mark(value)}
              >
                {MEMBERSHIP_LABEL[value]}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
