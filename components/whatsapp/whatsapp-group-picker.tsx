/**
 * Pick a WhatsApp group from the groups the church's linked number is in
 * (REPORTS_STATEMENT_WHATSAPP S5), instead of pasting a group id.
 *
 * - Searchable by name or id; "Refresh" asks WhatsApp again (skips the
 *   gateway's one-minute cache).
 * - A saved id that is not in the list stays selectable and is flagged, so an
 *   old setting is never silently lost.
 * - `departmentId` lets people who run that department's campaigns (not only
 *   admins) load the list; the server checks it.
 *
 * Reused by the campaign form, the church announcements setting and (S6) the
 * post-profile editor.
 */

"use client";

import { useId, useMemo, useState } from "react";
import { useQuery } from "@apollo/client/react";
import { AlertCircle, AlertTriangle, RotateCw } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  GET_WHATSAPP_GROUPS,
  type WhatsappGroupsData,
  type WhatsappGroupsVars,
} from "@/lib/graphql/whatsapp-posts";

export const NOT_IN_LIST_WARNING = "This group is not in the linked WhatsApp's groups.";

export interface WhatsAppGroupPickerProps {
  /** The selected group id ("" = none). */
  value: string;
  onChange: (groupId: string) => void;
  /** Offer a "no group" choice (default true). */
  allowBlank?: boolean;
  /** Text of the "no group" choice. */
  blankLabel?: string;
  /** Visible label; omit to render without one (the caller labels it). */
  label?: string;
  /** Help text under the picker. */
  description?: string;
  /** Id for the <select>, so a caller's own <Label htmlFor> can point at it. */
  id?: string;
  /** The department whose campaign or profile this is (lets department admins load the list). */
  departmentId?: string | null;
  /**
   * Wait for `departmentId` before asking for the list (forms used by
   * non-admins, who may only list groups for a department they run).
   */
  requireDepartment?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
}

const SELECT_CLASS =
  "border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-9 w-full rounded-md border px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive";

export function WhatsAppGroupPicker({
  value,
  onChange,
  allowBlank = true,
  blankLabel = "No group",
  label,
  description,
  id,
  departmentId,
  requireDepartment = false,
  disabled,
  invalid,
  className,
}: WhatsAppGroupPickerProps) {
  const generated = useId();
  const selectId = id ?? `whatsapp-group-${generated}`;
  const searchId = `${selectId}-search`;
  const [search, setSearch] = useState("");

  const waiting = requireDepartment && !departmentId;
  const { data, error, loading, refetch } = useQuery<WhatsappGroupsData, WhatsappGroupsVars>(GET_WHATSAPP_GROUPS, {
    variables: { refresh: false, departmentId: departmentId ?? null },
    notifyOnNetworkStatusChange: true,
    skip: waiting,
  });
  const groups = useMemo(() => data?.whatsappGroups ?? [], [data]);
  const listed = groups.some((g) => g.id === value);
  const unlisted = Boolean(value) && !loading && Boolean(data) && !listed;

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return groups;
    // Keep the selected group visible while filtering, so the <select> never jumps.
    return groups.filter((g) => g.id === value || g.name.toLowerCase().includes(needle) || g.id.includes(needle));
  }, [groups, search, value]);

  const refresh = () => void refetch({ refresh: true, departmentId: departmentId ?? null }).catch(() => undefined);
  const current = groups.find((g) => g.id === value);

  return (
    <div className={cn("space-y-2", className)} data-testid="whatsapp-group-picker">
      {label ? <Label htmlFor={selectId}>{label}</Label> : null}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id={searchId}
          type="search"
          aria-label="Search WhatsApp groups"
          placeholder="Search groups"
          value={search}
          disabled={disabled || (!data && loading)}
          onChange={(e) => setSearch(e.target.value)}
          className="sm:max-w-56"
        />
        <select
          id={selectId}
          className={SELECT_CLASS}
          value={value}
          disabled={disabled || waiting || (loading && !data)}
          aria-invalid={invalid || unlisted ? true : undefined}
          onChange={(e) => onChange(e.target.value)}
        >
          {allowBlank ? <option value="">{blankLabel}</option> : null}
          {value && !listed ? <option value={value}>Saved group ({value})</option> : null}
          {shown.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name || g.id}
            </option>
          ))}
        </select>
        <Button type="button" variant="outline" size="sm" className="h-9 shrink-0" disabled={disabled || waiting || loading} onClick={refresh}>
          <RotateCw className={cn("size-4", loading && "animate-spin")} /> Refresh
        </Button>
      </div>

      {current ? <p className="font-mono text-xs text-muted-foreground break-all">{current.id}</p> : null}

      {unlisted ? (
        <Alert>
          <AlertTriangle />
          <AlertDescription>{NOT_IN_LIST_WARNING}</AlertDescription>
        </Alert>
      ) : null}

      {waiting ? (
        <p className="text-xs text-muted-foreground">Choose the department first to see the WhatsApp groups.</p>
      ) : error ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription className="flex flex-wrap items-center gap-2">
            <span>Could not load the WhatsApp groups: {error.message}</span>
            <Button type="button" size="sm" variant="outline" disabled={loading} onClick={refresh}>
              <RotateCw className="size-4" /> Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : description ? (
        <p className="text-xs text-muted-foreground">{description}</p>
      ) : null}

      {!error && data && groups.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          The linked WhatsApp number is in no groups yet. Add it to a group, then press Refresh.
        </p>
      ) : null}
    </div>
  );
}
