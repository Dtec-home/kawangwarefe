"use client";

/**
 * "Parents of my children" on /profile/family (ADR-0026): each child with all
 * their parents, and a way to ask for the other parent to be added (by their
 * member number). An admin or treasurer approves the request.
 */

import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client/react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RELATIONSHIPS } from "@/components/members/family/member-family-dialog";
import { MY_FAMILY, REQUEST_SECOND_PARENT, type FamilyChild } from "@/lib/graphql/family";

function AskForParent({ child }: { child: FamilyChild }) {
  const [open, setOpen] = useState(false);
  const [memberNumber, setMemberNumber] = useState("");
  const [relationship, setRelationship] = useState("guardian");
  const [error, setError] = useState<string | null>(null);
  const [ask, { loading }] = useMutation(REQUEST_SECOND_PARENT);

  const submit = async () => {
    setError(null);
    try {
      const { data } = await ask({
        variables: { childId: child.id, memberNumber: memberNumber.trim(), relationship },
      });
      const result = data?.requestSecondParent;
      if (!result?.success) {
        setError(result?.message ?? "Could not send the request");
        return;
      }
      toast.success(result.message);
      setOpen(false);
      setMemberNumber("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the request");
    }
  };

  if (!open) {
    return (
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Add the other parent
      </Button>
    );
  }
  const idBase = `other-parent-${child.id}`;
  return (
    <div className="mt-2 space-y-2 rounded-md border p-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`${idBase}-number`}>Their member number</Label>
          <Input id={`${idBase}-number`} value={memberNumber} onChange={(e) => setMemberNumber(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${idBase}-relationship`}>They are the child&apos;s</Label>
          <select
            id={`${idBase}-relationship`}
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
            value={relationship}
            onChange={(e) => setRelationship(e.target.value)}
          >
            {RELATIONSHIPS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button size="sm" onClick={submit} disabled={loading || !memberNumber.trim()}>
          Send request
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

export function MyChildrenParents() {
  const { data } = useQuery(MY_FAMILY, { fetchPolicy: "cache-and-network" });
  const children = data?.myFamily?.children ?? [];
  if (children.length === 0) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Parents of my children</CardTitle>
        <CardDescription>
          A child can have two parents in the church. An admin approves adding the other parent.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y" aria-label="Children and their parents">
          {children.map((c) => (
            <li key={c.id} className="space-y-1 py-3">
              <p className="font-medium">{c.fullName}</p>
              <p className="text-sm text-muted-foreground">Parents: {c.parentNames.join(" and ")}</p>
              {c.parentNames.length < 2 && <AskForParent child={c} />}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
