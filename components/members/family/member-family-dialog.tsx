"use client";

/**
 * A member's parents and children (ADR-0026): admins and treasurers add or
 * remove parent links. A child can have two parents; the contact parent is
 * the one whose phone the child's messages use.
 */

import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client/react";
import { toast } from "sonner";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { MemberSearch } from "@/components/members/family/member-search";
import {
  LINK_PARENT,
  MEMBER_FAMILY,
  UNLINK_PARENT,
  type FamilyMember,
} from "@/lib/graphql/family";

export const RELATIONSHIPS = [
  { value: "guardian", label: "Guardian" },
  { value: "mother", label: "Mother" },
  { value: "father", label: "Father" },
  { value: "other", label: "Other" },
];

const SELECT = "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm";

export function MemberFamilyDialog({
  open,
  onOpenChange,
  memberId,
  memberName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  memberId: string;
  memberName: string;
}) {
  const { data, loading, refetch } = useQuery(MEMBER_FAMILY, {
    variables: { memberId },
    skip: !open,
    fetchPolicy: "network-only",
  });
  const [link, { loading: linking }] = useMutation(LINK_PARENT);
  const [unlink] = useMutation(UNLINK_PARENT);
  const [relationship, setRelationship] = useState("guardian");

  const family = data?.memberFamily;
  const known = [memberId, ...(family?.parents ?? []).map((p) => p.id), ...(family?.children ?? []).map((c) => c.id)];

  const run = async (promise: Promise<{ success: boolean; message: string } | undefined>) => {
    try {
      const result = await promise;
      if (result?.success) toast.success(result.message);
      else toast.error(result?.message ?? "Could not save");
      await refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    }
  };

  const addLink = (childId: string, parentId: string) =>
    run(link({ variables: { childId, parentId, relationship } }).then((r) => r.data?.linkParent));
  const removeLink = (childId: string, parentId: string) =>
    run(unlink({ variables: { childId, parentId } }).then((r) => r.data?.unlinkParent));

  const row = (m: FamilyMember, onRemove: () => void, removeLabel: string) => (
    <li key={m.id} className="flex items-center justify-between py-2">
      <div>
        <p className="text-sm font-medium">{m.fullName}</p>
        <p className="text-xs text-muted-foreground">
          #{m.memberNumber}
          {m.isContactParent ? " · contact parent" : ""}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {m.isMinor && <StatusBadge variant="info">Minor</StatusBadge>}
        <Button size="sm" variant="ghost" aria-label={removeLabel} title={removeLabel} onClick={onRemove}>
          <X className="h-4 w-4" />
        </Button>
      </div>
    </li>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Family of {memberName}</DialogTitle>
          <DialogDescription>
            A child can have two parents. Gifts a parent makes for children split across that parent&apos;s children.
          </DialogDescription>
        </DialogHeader>
        {loading && !family ? (
          <Skeleton className="h-24 w-full" />
        ) : family ? (
          <div className="space-y-5">
            <section aria-label="Parents" className="space-y-2">
              <h3 className="text-sm font-semibold">Parents</h3>
              {family.parents.length === 0 ? (
                <p className="text-sm text-muted-foreground">No parent linked.</p>
              ) : (
                <ul className="divide-y">
                  {family.parents.map((p) =>
                    row(p, () => removeLink(memberId, p.id), `Remove ${p.fullName} as a parent`),
                  )}
                </ul>
              )}
            </section>
            <section aria-label="Children" className="space-y-2">
              <h3 className="text-sm font-semibold">Children</h3>
              {family.children.length === 0 ? (
                <p className="text-sm text-muted-foreground">No child linked.</p>
              ) : (
                <ul className="divide-y">
                  {family.children.map((c) =>
                    row(c, () => removeLink(c.id, memberId), `Remove ${c.fullName} as a child`),
                  )}
                </ul>
              )}
            </section>
            <section className="space-y-3 rounded-md border p-3">
              <div className="space-y-1.5">
                <Label htmlFor="family-relationship">Relationship</Label>
                <select
                  id="family-relationship"
                  className={SELECT}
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
              <MemberSearch
                id="family-add-parent"
                label="Add a parent"
                excludeIds={known}
                onPick={(m) => !linking && addLink(memberId, m.id)}
              />
              <MemberSearch
                id="family-add-child"
                label="Add a child"
                excludeIds={known}
                onPick={(m) => !linking && addLink(m.id, memberId)}
              />
            </section>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
