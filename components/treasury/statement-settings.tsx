"use client";

/**
 * Cash statement settings (REPORTS_STATEMENT_WHATSAPP S2/S4): which purpose is
 * shown as the Local Church Budget block on the summary page (S2), and the order of the
 * statement's columns, dragged within the trust and local groups (S4).
 * Staff can see the settings; only the treasurer or an admin can change them
 * (the backend refuses everyone else).
 */

import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client/react";
import { AlertCircle, Columns3, GripVertical, Landmark } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { SortableList } from "@/components/ui/sortable-list";
import {
  GET_CASH_STATEMENT_SETTINGS,
  SET_STATEMENT_COLUMN_ORDER,
  SET_STATEMENT_LCB_PURPOSE,
  type CashStatementSettingsData,
  type SetStatementColumnOrderData,
  type SetStatementColumnOrderVars,
  type StatementColumnOrder,
  type SetStatementLcbPurposeData,
  type SetStatementLcbPurposeVars,
} from "@/lib/graphql/statement-settings";

/** Select value for "no LCB block" (Radix Select cannot use an empty string). */
export const NO_LCB = "none";

export function LcbPurposeCard({ canEdit }: { canEdit: boolean }) {
  const { data, loading, error } = useQuery<CashStatementSettingsData>(GET_CASH_STATEMENT_SETTINGS, {
    fetchPolicy: "network-only",
  });
  const [setLcb, { loading: saving }] = useMutation<SetStatementLcbPurposeData, SetStatementLcbPurposeVars>(
    SET_STATEMENT_LCB_PURPOSE,
    { refetchQueries: [GET_CASH_STATEMENT_SETTINGS] },
  );
  const saved = data?.cashStatementSettings.lcbPurpose?.id ?? NO_LCB;
  // The user's unsaved choice; null = show what is saved.
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? saved;

  const handleSave = async () => {
    try {
      const { data: result } = await setLcb({ variables: { purposeId: value === NO_LCB ? null : value } });
      const response = result?.setStatementLcbPurpose;
      if (response?.success) {
        setDraft(null);
        toast.success(response.message);
      } else toast.error(response?.message ?? "Could not save the Local Church Budget purpose.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the Local Church Budget purpose.");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Landmark className="h-5 w-5" aria-hidden />
          Local Church Budget (LCB) on the summary page
        </CardTitle>
        <CardDescription>
          The purpose shown on its own as the Local Church Budget block, under the trust funds remitted. Its money stays in its
          department&apos;s column. Choose &quot;No Local Church Budget block&quot; to hide it.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <Skeleton className="h-9 w-72" />
        ) : error ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Could not load the settings</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="lcb-purpose">Local Church Budget purpose</Label>
              <Select value={value} onValueChange={setDraft} disabled={!canEdit || saving}>
                <SelectTrigger id="lcb-purpose" className="w-72" aria-label="Local Church Budget purpose">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_LCB}>No Local Church Budget block</SelectItem>
                  {data?.cashStatementSettings.purposes.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.departmentName} – {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {canEdit && (
              <Button onClick={handleSave} disabled={saving || value === saved}>
                {saving ? "Saving…" : "Save Local Church Budget purpose"}
              </Button>
            )}
          </div>
        )}
        {!canEdit && (
          <p className="text-xs text-muted-foreground">Only the treasurer or an admin can change this.</p>
        )}
      </CardContent>
    </Card>
  );
}

type ColumnItem = StatementColumnOrder & { id: string };

function ColumnGroupList({
  title,
  items,
  startIndex,
  canEdit,
  onReorder,
}: {
  title: string;
  items: ColumnItem[];
  startIndex: number;
  canEdit: boolean;
  onReorder: (ids: string[]) => void;
}) {
  return (
    <section aria-label={title} className="space-y-2">
      <h3 className="text-sm font-medium">
        {title} <span className="text-muted-foreground">({items.length})</span>
      </h3>
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">None</p>
      ) : (
        <SortableList
          items={items}
          onReorder={onReorder}
          disabled={!canEdit}
          className="space-y-1.5"
          renderItem={(item, index, handle) => (
            <div
              data-testid="statement-column"
              data-key={item.key}
              className="flex items-center gap-2 rounded-md border bg-card px-2 py-1.5 text-sm shadow-xs"
            >
              {canEdit && (
                <button
                  type="button"
                  ref={handle.setActivatorNodeRef}
                  {...handle.attributes}
                  {...handle.listeners}
                  aria-label={`Move ${item.label}`}
                  className="cursor-grab touch-none text-muted-foreground hover:text-foreground"
                >
                  <GripVertical className="h-4 w-4" aria-hidden />
                </button>
              )}
              <span className="w-6 tabular-nums text-muted-foreground">{startIndex + index + 1}.</span>
              <span className="font-medium">{item.label}</span>
            </div>
          )}
        />
      )}
    </section>
  );
}

export function ColumnOrderCard({ canEdit }: { canEdit: boolean }) {
  const { data, loading, error } = useQuery<CashStatementSettingsData>(GET_CASH_STATEMENT_SETTINGS, {
    fetchPolicy: "network-only",
  });
  const [saveOrder, { loading: saving }] = useMutation<SetStatementColumnOrderData, SetStatementColumnOrderVars>(
    SET_STATEMENT_COLUMN_ORDER,
    { refetchQueries: [GET_CASH_STATEMENT_SETTINGS] },
  );
  const columns = data?.cashStatementSettings.columnOrder ?? [];
  const savedTrust = columns.filter((c) => c.isTrust).map((c) => c.key);
  const savedLocal = columns.filter((c) => !c.isTrust).map((c) => c.key);
  // Unsaved drags; null = show the saved order.
  const [draft, setDraft] = useState<{ trust: string[]; local: string[] } | null>(null);
  const trust = draft?.trust ?? savedTrust;
  const local = draft?.local ?? savedLocal;
  const byKey = new Map(columns.map((c) => [c.key, c]));
  const items = (keys: string[]): ColumnItem[] =>
    keys.flatMap((key) => {
      const column = byKey.get(key);
      return column ? [{ ...column, id: key }] : [];
    });
  const changed = draft !== null && [...trust, ...local].join() !== [...savedTrust, ...savedLocal].join();
  const anyPlaced = columns.some((c) => c.placed);

  const submit = async (keys: string[]) => {
    try {
      const { data: result } = await saveOrder({ variables: { keys } });
      const response = result?.setStatementColumnOrder;
      if (response?.success) {
        setDraft(null);
        toast.success(response.message);
      } else {
        toast.error(response?.message ?? "Could not save the column order.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the column order.");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Columns3 className="h-5 w-5" aria-hidden />
          Column order
        </CardTitle>
        <CardDescription>
          Drag the columns into the order the statement should print them. Trust funds always come first, then local
          funds. New departments go to the end of their group until you place them.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-3/4" />
          </div>
        ) : error ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Could not load the columns</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        ) : (
          <>
            <div className="grid gap-6 md:grid-cols-2">
              <ColumnGroupList
                title="Trust funds"
                items={items(trust)}
                startIndex={0}
                canEdit={canEdit && !saving}
                onReorder={(ids) => setDraft({ trust: ids, local })}
              />
              <ColumnGroupList
                title="Local funds"
                items={items(local)}
                startIndex={trust.length}
                canEdit={canEdit && !saving}
                onReorder={(ids) => setDraft({ trust, local: ids })}
              />
            </div>
            <div aria-label="Header preview" className="rounded-md bg-muted/50 p-3 text-xs">
              <span className="font-medium">Header preview: </span>
              NAME · RECEIPT No. · RECEIPT TOTAL · {items([...trust, ...local]).map((c) => c.label).join(" · ")}
            </div>
            {canEdit ? (
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => void submit([...trust, ...local])} disabled={saving || !changed}>
                  {saving ? "Saving…" : "Save column order"}
                </Button>
                {draft !== null && (
                  <Button variant="ghost" onClick={() => setDraft(null)} disabled={saving}>
                    Discard changes
                  </Button>
                )}
                {anyPlaced && (
                  <Button variant="outline" onClick={() => void submit([])} disabled={saving}>
                    Reset to default order
                  </Button>
                )}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Only the treasurer or an admin can change this.</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
