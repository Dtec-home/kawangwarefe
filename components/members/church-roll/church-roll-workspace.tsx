"use client";

/** Upload the clerk's list, settle the unclear rows, apply, undo. An upload marks nobody. */

import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client/react";
import { toast } from "sonner";

import { ROLL_STATE_LABEL, RollRowCard } from "@/components/members/church-roll/roll-row-card";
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  APPLY_CHURCH_ROLL,
  CHURCH_ROLL_BATCH,
  CHURCH_ROLL_BATCHES,
  LEAVE_OUT_NEW_PEOPLE,
  UNDO_CHURCH_ROLL,
  UPLOAD_CHURCH_ROLL,
  type RollRowState,
} from "@/lib/graphql/church-roll";

const FILTERS: (RollRowState | "all")[] = ["review", "ready", "applied", "skipped", "all"];
const PAGE = 50;

/** A file's bytes as base64, in chunks: one call with a large file overflows the stack. */
export async function toBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}

function UploadForm({ onUploaded }: { onUploaded: (batchId: string) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [upload, { loading }] = useMutation(UPLOAD_CHURCH_ROLL);

  const submit = async () => {
    if (!file) return;
    setError(null);
    try {
      const csv = file.name.toLowerCase().endsWith(".csv");
      const content = csv ? await file.text() : await toBase64(file);
      const { data } = await upload({
        variables: { content, fileType: csv ? "csv" : "excel", sourceName: file.name },
      });
      const result = data?.uploadChurchRoll;
      if (!result?.success || !result.batch) {
        setError(result?.message ?? "Could not read the list");
        return;
      }
      toast.success(result.message);
      onUploaded(result.batch.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read the list");
    }
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor="church-roll-file">The clerk&apos;s list (.xlsx or .csv)</Label>
        <Input
          id="church-roll-file"
          type="file"
          accept=".xlsx,.csv"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <p className="text-sm text-muted-foreground">
          The church records system&apos;s export works as it is. For any other list, put headings in the first row:
          Full name, Phone, Phone 2, Roll number, Status. Only the name is required. Status is Active, Transferred or
          Deceased; empty means Active.
        </p>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <Button onClick={submit} disabled={loading || !file}>
        {loading ? "Reading…" : "Read the list"}
      </Button>
    </div>
  );
}

function BatchReview({ batchId, onChanged }: { batchId: string; onChanged: () => void }) {
  const { data, error, refetch } = useQuery(CHURCH_ROLL_BATCH, {
    variables: { id: batchId },
    fetchPolicy: "network-only",
  });
  const [chosen, setChosen] = useState<RollRowState | "all" | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [confirm, setConfirm] = useState<"apply" | "undo" | null>(null);
  const [apply, { loading: applying }] = useMutation(APPLY_CHURCH_ROLL);
  const [leaveOutNew, { loading: leavingOut }] = useMutation(LEAVE_OUT_NEW_PEOPLE);
  const [undo, { loading: undoing }] = useMutation(UNDO_CHURCH_ROLL);

  if (error) return <p role="alert" className="text-sm text-destructive">{error.message}</p>;
  const batch = data?.churchRollBatch;
  if (!batch) return null;
  const { counts } = batch;
  const filter = chosen ?? (counts.review > 0 ? "review" : "all");
  const rows = filter === "all" ? batch.rows : batch.rows.filter((r) => r.state === filter);

  const run = async (promise: Promise<{ success: boolean; message: string } | undefined>) => {
    try {
      const result = await promise;
      if (result?.success) toast.success(result.message);
      else toast.error(result?.message ?? "Could not save");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    }
    await refetch();
    onChanged();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold">{batch.sourceName}</h3>
          <p className="text-sm text-muted-foreground" data-testid="church-roll-summary">
            {counts.total} people · {counts.ready} ready ({counts.new} new) · {counts.review} need a decision
            {counts.applied > 0 && ` · ${counts.applied} applied`}
            {batch.status === "undone" && " · undone"}
          </p>
        </div>
        {batch.status === "review" && (
          <Button disabled={applying || counts.review > 0 || counts.ready === 0} onClick={() => setConfirm("apply")}>
            {applying ? "Applying…" : `Apply ${counts.ready} people`}
          </Button>
        )}
        {batch.status === "applied" && (
          <Button variant="outline" disabled={undoing} onClick={() => setConfirm("undo")}>
            Undo this list
          </Button>
        )}
      </div>
      {batch.status === "review" && counts.review > 0 && (
        <p className="text-sm">Decide every unclear row, or leave it out, before you apply.</p>
      )}

      {batch.status === "review" && counts.new > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
          <p className="text-sm">
            {counts.new} not found here will be added as new people. Some may already be here under another name.
          </p>
          <Button
            variant="outline"
            size="sm"
            disabled={leavingOut}
            onClick={() =>
              void run(leaveOutNew({ variables: { batchId } }).then((r) => r.data?.leaveOutNewChurchRollPeople))
            }
          >
            Leave all {counts.new} out
          </Button>
        </div>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Show rows">
        {FILTERS.map((f) => (
          <Button
            key={f}
            size="sm"
            aria-pressed={filter === f}
            variant={filter === f ? "default" : "outline"}
            onClick={() => {
              setChosen(f);
              setShown(PAGE);
            }}
          >
            {f === "all" ? "All" : ROLL_STATE_LABEL[f]} ({f === "all" ? counts.total : counts[f]})
          </Button>
        ))}
      </div>

      <ul className="space-y-2" aria-label="People on the list">
        {rows.slice(0, shown).map((row) => (
          <RollRowCard key={row.id} row={row} editable={batch.status === "review"} onSaved={() => void refetch()} />
        ))}
        {rows.length === 0 && <li className="p-4 text-center text-sm text-muted-foreground">No rows here.</li>}
      </ul>
      {rows.length > shown && (
        <Button variant="outline" onClick={() => setShown(shown + PAGE)}>
          Show more ({rows.length - shown} left)
        </Button>
      )}

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm === "undo" ? "Undo this list?" : `Mark ${counts.ready} people?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "undo"
                ? "Everyone it marked goes back to what they were before. People it added are removed, unless they have given since. Marks changed since then stay."
                : `${counts.new} of them are added as new people. Giving, receipts and sign-in do not change for people already here. You can undo this.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                void (confirm === "undo"
                  ? run(undo({ variables: { batchId } }).then((r) => r.data?.undoChurchRoll))
                  : run(apply({ variables: { batchId } }).then((r) => r.data?.applyChurchRoll)))
              }
            >
              {confirm === "undo" ? "Undo this list" : "Apply"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function ChurchRollWorkspace({ onChanged }: { onChanged?: () => void }) {
  const { data, refetch } = useQuery(CHURCH_ROLL_BATCHES, { fetchPolicy: "network-only" });
  const batches = data?.churchRollBatches ?? [];
  const [chosen, setChosen] = useState<string | null>(null);
  const batchId = chosen ?? batches[0]?.id ?? null;
  const changed = () => {
    void refetch();
    onChanged?.();
  };

  return (
    <div className="space-y-6">
      <UploadForm
        onUploaded={(id) => {
          setChosen(id);
          changed();
        }}
      />
      {batches.length > 1 && (
        <div className="space-y-1.5">
          <Label htmlFor="church-roll-batch">Earlier lists</Label>
          <select
            id="church-roll-batch"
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
      {batchId && <BatchReview key={batchId} batchId={batchId} onChanged={changed} />}
    </div>
  );
}
