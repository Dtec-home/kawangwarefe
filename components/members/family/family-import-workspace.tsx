"use client";

/**
 * Import the parents-and-children list (ADR-0026, D-C11/D-C12).
 *
 * Upload the numbered list or a CSV → every row is matched → the admin
 * reviews (filters: needs review, ready, waiting, applied, repeats,
 * skipped) → "Apply" links the ready rows. A waiting row settled after apply
 * goes in straight away. "Undo" removes only what the import did.
 */

import { PHONE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { useUiLook } from "@/lib/ui-look/ui-look-provider";
import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client/react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge, type StatusVariant } from "@/components/ui/status-badge";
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
import { ImportRowDialog } from "@/components/members/family/import-row-dialog";
import {
  APPLY_FAMILY_IMPORT,
  CHILD_STATUS_LABEL,
  FAMILY_IMPORT_BATCH,
  FAMILY_IMPORT_BATCHES,
  PARENT_STATUS_LABEL,
  RECHECK_FAMILY_IMPORT,
  STATE_LABEL,
  UNDO_FAMILY_IMPORT,
  UPLOAD_FAMILY_LIST,
  type FamilyImportRow,
  type RowState,
} from "@/lib/graphql/family";

const FILTERS: (RowState | "all")[] = ["all", "review", "ready", "waiting", "applied", "duplicate", "skipped"];

const STATE_VARIANT: Record<RowState, StatusVariant> = {
  ready: "info",
  review: "warning",
  waiting: "warning",
  applied: "success",
  duplicate: "neutral",
  skipped: "neutral",
};

function UploadForm({ onUploaded }: { onUploaded: (batchId: string) => void }) {
  const [text, setText] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [upload, { loading }] = useMutation(UPLOAD_FAMILY_LIST);

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    setText(await file.text());
    setSourceName(file.name);
  };

  const submit = async () => {
    setError(null);
    try {
      const { data } = await upload({ variables: { text, sourceName: sourceName.trim() || "Family list" } });
      const result = data?.uploadFamilyList;
      if (!result?.success || !result.batch) {
        setError(result?.message ?? "Could not read the list");
        return;
      }
      toast.success(result.message);
      setText("");
      setSourceName("");
      onUploaded(result.batch.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read the list");
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="family-list-file">List file (.txt or .csv)</Label>
          <Input
            id="family-list-file"
            type="file"
            accept=".txt,.csv,text/plain,text/csv"
            onChange={(e) => void readFile(e.target.files?.[0])}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="family-list-name">Name of this list</Label>
          <Input
            id="family-list-name"
            value={sourceName}
            placeholder="e.g. Children list December"
            onChange={(e) => setSourceName(e.target.value)}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="family-list-text">Or paste the list</Label>
        <Textarea
          id="family-list-text"
          rows={8}
          value={text}
          placeholder={"1. Parent Name\n.Child Name\n.Child Name\n2. Parent Name\n.Child Name"}
          onChange={(e) => setText(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          One family per number, its children on the lines under it. A CSV needs parent and child columns. The list
          is kept only in this import; nothing is linked until you apply.
        </p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button onClick={submit} disabled={loading || !text.trim()}>
        {loading ? "Reading…" : "Read the list"}
      </Button>
    </div>
  );
}

function matchText(row: FamilyImportRow): { parent: string; child: string } {
  const parent = row.parent?.fullName ?? row.newParentName ?? "";
  const child = row.child?.fullName ?? (row.newChildName ? `${row.newChildName} (new)` : "");
  return {
    parent: `${PARENT_STATUS_LABEL[row.parentStatus] ?? row.parentStatus}${parent ? `: ${parent}` : ""}`,
    child: `${CHILD_STATUS_LABEL[row.childStatus] ?? row.childStatus}${child ? `: ${child}` : ""}`,
  };
}

function BatchReview({ batchId, onChanged }: { batchId: string; onChanged: () => void }) {
  const { data, refetch } = useQuery(FAMILY_IMPORT_BATCH, { variables: { id: batchId }, fetchPolicy: "network-only" });
  const [filter, setFilter] = useState<RowState | "all">("all");
  const [open, setOpen] = useState<FamilyImportRow | null>(null);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const isPhone = useMediaQuery(PHONE_QUERY);
  const isNewLook = useUiLook().look === "new";
  const phoneCards = isPhone && isNewLook;
  const [apply, { loading: applying }] = useMutation(APPLY_FAMILY_IMPORT);
  const [undo, { loading: undoing }] = useMutation(UNDO_FAMILY_IMPORT);
  const [recheck, { loading: rechecking }] = useMutation(RECHECK_FAMILY_IMPORT);

  const batch = data?.familyImportBatch;
  if (!batch) return null;
  const rows = filter === "all" ? batch.rows : batch.rows.filter((r) => r.state === filter);
  const count = (f: RowState | "all") => (f === "all" ? batch.counts.total : batch.counts[f]);
  const refresh = async () => {
    const fresh = await refetch();
    if (open) setOpen(fresh.data?.familyImportBatch?.rows.find((r) => r.id === open.id) ?? null);
    onChanged();
  };

  const run = async (
    promise: Promise<{ success: boolean; message: string } | undefined>,
  ) => {
    try {
      const result = await promise;
      if (result?.success) toast.success(result.message);
      else toast.error(result?.message ?? "Could not save");
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">{batch.sourceName}</h2>
          <p className="text-sm text-muted-foreground" data-testid="family-import-summary">
            {batch.counts.total} children · {batch.counts.ready} ready · {batch.counts.review} need review ·{" "}
            {batch.counts.waiting} waiting · {batch.counts.applied} applied
            {batch.status === "undone" ? " · undone" : ""}
          </p>
        </div>
        {batch.status !== "undone" && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={rechecking}
              onClick={() => run(recheck({ variables: { batchId } }).then((r) => r.data?.recheckFamilyImport))}
            >
              Match again
            </Button>
            <Button
              disabled={applying || batch.counts.ready === 0}
              onClick={() => run(apply({ variables: { batchId } }).then((r) => r.data?.applyFamilyImport))}
            >
              {applying ? "Applying…" : `Apply ${batch.counts.ready} ready`}
            </Button>
            {batch.status === "applied" && (
              <Button variant="outline" disabled={undoing} onClick={() => setConfirmUndo(true)}>
                Undo import
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter rows">
        {FILTERS.map((f) => (
          <Button
            key={f}
            role="tab"
            aria-selected={filter === f}
            size="sm"
            variant={filter === f ? "default" : "outline"}
            onClick={() => setFilter(f)}
          >
            {f === "all" ? "All" : STATE_LABEL[f]} ({count(f)})
          </Button>
        ))}
      </div>

      {phoneCards ? (
        // S6: one card per row on a phone in the new look, no sideways scroll.
        <ul aria-label="Import rows" className="space-y-2">
          {rows.map((row) => {
            const match = matchText(row);
            return (
              <li key={row.id} className="space-y-2 rounded-md border p-3 text-sm" data-testid="family-import-row">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">#{row.entryNo}</span>
                  <StatusBadge variant={STATE_VARIANT[row.state]}>{STATE_LABEL[row.state]}</StatusBadge>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
                  <dt className="text-muted-foreground">Parent</dt>
                  <dd>{row.parentName} → {match.parent}</dd>
                  <dt className="text-muted-foreground">Child</dt>
                  <dd>
                    {row.childName} → {match.child}
                    {row.note && <span className="block text-xs text-muted-foreground">{row.note}</span>}
                  </dd>
                </dl>
                {!row.appliedAt && !row.duplicateOfId && batch.status !== "undone" && (
                  <Button size="sm" variant="outline" className="w-full" onClick={() => setOpen(row)}>
                    Review
                  </Button>
                )}
              </li>
            );
          })}
          {rows.length === 0 && <li className="p-4 text-center text-muted-foreground">No rows here.</li>}
        </ul>
      ) : (
      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left">
            <tr>
              <th className="p-2">#</th>
              <th className="p-2">Listed parent</th>
              <th className="p-2">Parent match</th>
              <th className="p-2">Listed child</th>
              <th className="p-2">Child match</th>
              <th className="p-2">State</th>
              <th className="p-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const match = matchText(row);
              return (
                <tr key={row.id} className="border-t align-top" data-testid="family-import-row">
                  <td className="p-2">{row.entryNo}</td>
                  <td className="p-2">{row.parentName}</td>
                  <td className="p-2">{match.parent}</td>
                  <td className="p-2">{row.childName}</td>
                  <td className="p-2">
                    {match.child}
                    {row.note && <span className="block text-xs text-muted-foreground">{row.note}</span>}
                  </td>
                  <td className="p-2">
                    <StatusBadge variant={STATE_VARIANT[row.state]}>{STATE_LABEL[row.state]}</StatusBadge>
                  </td>
                  <td className="p-2 text-right">
                    {!row.appliedAt && !row.duplicateOfId && batch.status !== "undone" && (
                      <Button size="sm" variant="outline" onClick={() => setOpen(row)}>
                        Review
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="p-4 text-center text-muted-foreground">
                  No rows here.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      )}

      <ImportRowDialog row={open} onClose={() => setOpen(null)} onSaved={refresh} />

      <AlertDialog open={confirmUndo} onOpenChange={setConfirmUndo}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Undo this import?</AlertDialogTitle>
            <AlertDialogDescription>
              The links it made are removed. Children and parents it added are removed too, unless they have gifts or
              other family links. Links that existed before stay.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => run(undo({ variables: { batchId } }).then((r) => r.data?.undoFamilyImport))}
            >
              Undo import
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function FamilyImportWorkspace() {
  const { data, refetch } = useQuery(FAMILY_IMPORT_BATCHES, { fetchPolicy: "network-only" });
  const batches = data?.familyImportBatches ?? [];
  const [chosen, setChosen] = useState<string | null>(null);
  const batchId = chosen ?? batches[0]?.id ?? null;

  return (
    <div className="space-y-6">
      <UploadForm
        onUploaded={(id) => {
          setChosen(id);
          void refetch();
        }}
      />
      {batches.length > 1 && (
        <div className="space-y-1.5">
          <Label htmlFor="family-import-batch">Import</Label>
          <select
            id="family-import-batch"
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm sm:w-auto"
            value={batchId ?? ""}
            onChange={(e) => setChosen(e.target.value)}
          >
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.sourceName} · {new Date(b.createdAt).toLocaleDateString()} · {b.status}
              </option>
            ))}
          </select>
        </div>
      )}
      {batchId && <BatchReview key={batchId} batchId={batchId} onChanged={() => void refetch()} />}
    </div>
  );
}
