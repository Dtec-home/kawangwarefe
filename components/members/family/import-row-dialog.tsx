"use client";

/**
 * Review one row of the family list (ADR-0026, D-C11): settle the parent
 * (pick, confirm, add as a new member with a phone, or skip) and the child
 * (link an existing member, add a new child, confirm, or skip). A parent
 * choice applies to every child of that family entry.
 */

import { useState } from "react";
import { useMutation } from "@apollo/client/react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MemberSearch } from "@/components/members/family/member-search";
import {
  CHILD_STATUS_LABEL,
  PARENT_STATUS_LABEL,
  RESOLVE_FAMILY_IMPORT_ROW,
  type FamilyImportRow,
  type ResolveVars,
} from "@/lib/graphql/family";

function splitName(name: string | null | undefined): [string, string] {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  return [words[0] ?? "", words.slice(1).join(" ")];
}

export function ImportRowDialog({
  row,
  onClose,
  onSaved,
}: {
  row: FamilyImportRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [resolve, { loading }] = useMutation(RESOLVE_FAMILY_IMPORT_ROW);
  const [parentFirst, setParentFirst] = useState("");
  const [parentLast, setParentLast] = useState("");
  const [phone, setPhone] = useState("");
  const [childFirst, setChildFirst] = useState("");
  const [childLast, setChildLast] = useState("");
  const [shownFor, setShownFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (row && shownFor !== row.id) {
    const [pf, pl] = splitName(row.newParentName ?? row.parentName);
    const [cf, cl] = splitName(row.newChildName ?? row.childName);
    setShownFor(row.id);
    setParentFirst(pf);
    setParentLast(pl);
    setPhone(row.newParentPhone ?? "");
    setChildFirst(cf);
    setChildLast(cl);
    setError(null);
  }

  const act = async (vars: Omit<ResolveVars, "rowId">) => {
    if (!row) return;
    setError(null);
    try {
      const { data } = await resolve({ variables: { rowId: row.id, ...vars } });
      const result = data?.resolveFamilyImportRow;
      if (!result?.success) {
        setError(result?.message ?? "Could not save");
        return;
      }
      toast.success(result.row?.state === "applied" ? "Linked" : "Saved");
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    }
  };

  const parentSettled = row?.parent ? row.parent.fullName : row?.newParentName;

  return (
    <Dialog open={row !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        {row && (
          <>
            <DialogHeader>
              <DialogTitle>
                Entry {row.entryNo}: {row.parentName} → {row.childName}
              </DialogTitle>
              <DialogDescription>
                Nothing is linked until the import is applied. A parent choice applies to every child of this entry.
              </DialogDescription>
            </DialogHeader>

            <section aria-label="Parent" className="space-y-3">
              <h3 className="text-sm font-semibold">
                Parent · {PARENT_STATUS_LABEL[row.parentStatus] ?? row.parentStatus}
                {parentSettled ? `: ${parentSettled}` : ""}
              </h3>
              {row.parentCandidates.length > 0 && (
                <ul className="divide-y rounded-md border" aria-label="Parent candidates">
                  {row.parentCandidates.map((c) => (
                    <li key={c.member_id} className="flex items-center justify-between p-2 text-sm">
                      <span>
                        {c.name} <span className="text-muted-foreground">#{c.member_number}</span>
                        <span className="block text-xs text-muted-foreground">
                          {c.gifts} gifts · {c.children} children linked
                        </span>
                      </span>
                      <Button
                        size="sm"
                        variant={row.parent?.id === String(c.member_id) ? "default" : "outline"}
                        disabled={loading}
                        onClick={() => act({ action: "pick_parent", memberId: String(c.member_id) })}
                      >
                        {row.parent?.id === String(c.member_id) ? "Chosen" : "Choose"}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-2">
                {row.parentStatus === "loose" && row.parent && (
                  <Button size="sm" disabled={loading} onClick={() => act({ action: "confirm_parent" })}>
                    Confirm {row.parent.fullName}
                  </Button>
                )}
                {row.parentStatus === "skip" ? (
                  <Button size="sm" variant="outline" disabled={loading} onClick={() => act({ action: "unskip_parent" })}>
                    Undo skip
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" disabled={loading} onClick={() => act({ action: "skip_parent" })}>
                    Skip this family
                  </Button>
                )}
              </div>
              <MemberSearch
                id="import-pick-parent"
                label="Or pick another member as the parent"
                onPick={(m) => act({ action: "pick_parent", memberId: m.id })}
              />
              <fieldset className="space-y-2 rounded-md border p-3">
                <legend className="px-1 text-sm font-medium">Not a member yet: add the parent</legend>
                <div className="grid gap-2 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label htmlFor="import-parent-first">First name</Label>
                    <Input id="import-parent-first" value={parentFirst} onChange={(e) => setParentFirst(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="import-parent-last">Last name</Label>
                    <Input id="import-parent-last" value={parentLast} onChange={(e) => setParentLast(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="import-parent-phone">Phone number</Label>
                    <Input
                      id="import-parent-phone"
                      inputMode="tel"
                      placeholder="07…"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={loading}
                  onClick={() => act({ action: "create_parent", firstName: parentFirst, lastName: parentLast, phone })}
                >
                  Add as a new member on apply
                </Button>
              </fieldset>
            </section>

            <section aria-label="Child" className="space-y-3">
              <h3 className="text-sm font-semibold">
                Child · {CHILD_STATUS_LABEL[row.childStatus] ?? row.childStatus}
                {row.child ? `: ${row.child.fullName}` : row.newChildName ? `: ${row.newChildName} (new)` : ""}
              </h3>
              {row.note && <p className="text-sm text-muted-foreground">{row.note}</p>}
              {row.childCandidates.length > 0 && (
                <ul className="divide-y rounded-md border" aria-label="Child candidates">
                  {row.childCandidates.map((c) => (
                    <li key={c.member_id} className="flex items-center justify-between p-2 text-sm">
                      <span>
                        {c.name} <span className="text-muted-foreground">#{c.member_number}</span>
                        {c.parents && <span className="block text-xs text-muted-foreground">Parents: {c.parents}</span>}
                      </span>
                      <Button
                        size="sm"
                        variant={row.child?.id === String(c.member_id) ? "default" : "outline"}
                        disabled={loading}
                        onClick={() => act({ action: "link_child", memberId: String(c.member_id) })}
                      >
                        {row.child?.id === String(c.member_id) ? "Linked" : "This child"}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-2">
                {(row.child || row.childFlagged) && row.childStatus !== "confirmed" && row.childStatus !== "skip" && (
                  <Button size="sm" disabled={loading} onClick={() => act({ action: "confirm_child" })}>
                    Confirm child
                  </Button>
                )}
                {row.childStatus === "skip" ? (
                  <Button size="sm" variant="outline" disabled={loading} onClick={() => act({ action: "unskip_child" })}>
                    Undo skip
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" disabled={loading} onClick={() => act({ action: "skip_child" })}>
                    Skip this child
                  </Button>
                )}
              </div>
              <fieldset className="space-y-2 rounded-md border p-3">
                <legend className="px-1 text-sm font-medium">Add as a new child</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="import-child-first">First name</Label>
                    <Input id="import-child-first" value={childFirst} onChange={(e) => setChildFirst(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="import-child-last">Last name</Label>
                    <Input id="import-child-last" value={childLast} onChange={(e) => setChildLast(e.target.value)} />
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={loading}
                  onClick={() => act({ action: "new_child", firstName: childFirst, lastName: childLast })}
                >
                  Use this name
                </Button>
              </fieldset>
            </section>

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="flex justify-end">
              <Button variant="outline" onClick={onClose}>
                Done
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
