"use client";

/**
 * "Report writers" (ADR-0024, FAMILY_GIVING §A): an admin, or a department's
 * own leader, names people who write that department's report for the open
 * period on its leader's behalf, and removes them. Removing a writer keeps
 * what they wrote. Search shows name and member number only (no phone).
 */

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@apollo/client/react";
import { Loader2, PenLine, Search, UserMinus, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ReportWriterResult } from "@/lib/department-reports/types";
import {
  ASSIGN_REPORT_WRITER,
  GET_REPORT_WRITER_CANDIDATES,
  GET_REPORT_WRITERS,
  REVOKE_REPORT_WRITER,
  isReportWriter,
} from "@/lib/graphql/department-reports";

import { reportErrorMessage } from "./editor/helpers";

/** Wait this long after the last keystroke before searching. */
export const SEARCH_DELAY_MS = 300;
export const SEARCH_MIN_CHARS = 2;

interface ManageWritersDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  periodId: string;
  department: { id: string; name: string };
  /** Called after a writer is added or removed (refresh the card or tracker). */
  onChanged?: () => void;
}

function useDebounced(value: string, delay: number): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function ManageWritersDialog({ open, onOpenChange, periodId, department, onChanged }: ManageWritersDialogProps) {
  const [search, setSearch] = useState("");
  const [forDepartment, setForDepartment] = useState(false);
  const term = useDebounced(search.trim(), SEARCH_DELAY_MS);

  const writersQuery = useQuery(GET_REPORT_WRITERS, {
    variables: { periodId, departmentId: department.id },
    skip: !open,
    fetchPolicy: "cache-and-network",
  });
  const candidatesQuery = useQuery(GET_REPORT_WRITER_CANDIDATES, {
    variables: { departmentId: department.id, search: term },
    skip: !open || term.length < SEARCH_MIN_CHARS,
    fetchPolicy: "network-only",
  });
  const [assign, { loading: assigning }] = useMutation(ASSIGN_REPORT_WRITER);
  const [revoke, { loading: revoking }] = useMutation(REVOKE_REPORT_WRITER);

  const writers = writersQuery.data?.reportWriters ?? [];
  const writerIds = new Set(writers.map((w) => w.member.id));
  const candidates = (candidatesQuery.data?.reportWriterCandidates ?? []).filter((c) => !writerIds.has(c.id));

  const settle = (result: ReportWriterResult | undefined, success: string) => {
    if (isReportWriter(result)) {
      toast.success(success);
      onChanged?.();
      // A failed refresh must not undo the success: the list just stays as it was.
      writersQuery.refetch().catch(() => undefined);
      return true;
    }
    toast.error(result ? reportErrorMessage(result) : "Something went wrong. Please try again.");
    return false;
  };

  const add = async (memberId: string, name: string) => {
    try {
      const { data } = await assign({
        variables: { periodId, departmentId: department.id, memberId, forDepartment },
      });
      if (settle(data?.assignReportWriter, `${name} can now write the ${department.name} report.`)) {
        setSearch("");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't add the writer.");
    }
  };

  const remove = async (id: string, name: string) => {
    try {
      const { data } = await revoke({ variables: { id } });
      settle(data?.revokeReportWriter, `${name} no longer writes the ${department.name} report.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't remove the writer.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg" data-testid="manage-writers-dialog">
        <DialogHeader>
          <DialogTitle>Report writers · {department.name}</DialogTitle>
          <DialogDescription>
            Writers can start, edit and hand in this department&apos;s report for this period, on the leader&apos;s
            behalf. They don&apos;t review reports or see the treasurer&apos;s live figures.
          </DialogDescription>
        </DialogHeader>

        <section aria-labelledby="writers-current" className="space-y-2">
          <h3 id="writers-current" className="text-sm font-medium">
            Writing now
          </h3>
          {writersQuery.loading && !writersQuery.data ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : writers.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nobody yet. Only the department&apos;s leaders can write it.</p>
          ) : (
            <ul className="divide-y rounded-md border" data-testid="writers-list">
              {writers.map((w) => (
                <li key={w.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{w.member.fullName}</p>
                    <p className="truncate text-xs text-muted-foreground">On behalf of {w.onBehalfOfLabel}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => remove(w.id, w.member.fullName)}
                    disabled={revoking}
                    aria-label={`Remove ${w.member.fullName}`}
                  >
                    <UserMinus aria-hidden="true" className="size-4" />
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="writers-add" className="space-y-3">
          <h3 id="writers-add" className="text-sm font-medium">
            Add a writer
          </h3>
          <div className="relative">
            <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Label htmlFor="writer-search" className="sr-only">
              Search members by name or member number
            </Label>
            <Input
              id="writer-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name or member number"
              className="pl-9"
              autoComplete="off"
            />
          </div>
          <div className="flex items-start gap-2">
            <Checkbox
              id="writer-for-department"
              checked={forDepartment}
              onCheckedChange={(v) => setForDepartment(v === true)}
            />
            <Label htmlFor="writer-for-department" className="text-sm font-normal leading-snug">
              Write on behalf of the department as a whole, not its leader
            </Label>
          </div>
          {term.length >= SEARCH_MIN_CHARS ? (
            candidatesQuery.loading ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 aria-hidden="true" className="size-4 animate-spin" /> Searching…
              </p>
            ) : candidates.length === 0 ? (
              <p className="text-sm text-muted-foreground">No member found. They must be registered and able to sign in.</p>
            ) : (
              <ul className="max-h-56 divide-y overflow-y-auto rounded-md border" data-testid="writer-candidates">
                {candidates.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{c.fullName}</p>
                      {c.memberNumber ? (
                        <p className="text-xs text-muted-foreground">Member {c.memberNumber}</p>
                      ) : null}
                    </div>
                    <Button size="sm" onClick={() => add(c.id, c.fullName)} disabled={assigning}>
                      <UserPlus aria-hidden="true" className="size-4" />
                      Add
                    </Button>
                  </li>
                ))}
              </ul>
            )
          ) : (
            <p className="text-xs text-muted-foreground">Type at least {SEARCH_MIN_CHARS} letters to search.</p>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}

/** The button that opens the dialog: shown only when the caller may manage writers. */
export function ManageWritersButton(props: Omit<ManageWritersDialogProps, "open" | "onOpenChange">) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="mobile-sm" onClick={() => setOpen(true)}>
        <PenLine aria-hidden="true" className="size-4" />
        Report writers
      </Button>
      {open ? <ManageWritersDialog {...props} open={open} onOpenChange={setOpen} /> : null}
    </>
  );
}
