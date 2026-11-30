/**
 * Section 8, Inventory (REPORTS_STATEMENT_WHATSAPP S1, D1): what the
 * department owns — item, quantity, condition and an optional note. The
 * section is optional; an empty inventory prints "None recorded.".
 */

"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  INVENTORY_CONDITIONS,
  INVENTORY_ITEM_MAX_CHARS,
  INVENTORY_MAX_QUANTITY,
  INVENTORY_NOTE_MAX_CHARS,
} from "@/lib/department-reports/sections";
import type { InventoryCondition, ReportSectionSpec } from "@/lib/department-reports/types";

import { moveRow, newRowKey, type InventoryRow } from "./helpers";
import { RowControls, moveFocusTarget, useFocusAfterRender } from "./row-controls";

interface InventorySectionEditorProps {
  spec: ReportSectionSpec;
  rows: InventoryRow[];
  onChange: (rows: InventoryRow[]) => void;
  describedBy?: string;
}

const SELECT_CLASS =
  "border-input dark:bg-input/30 focus-visible:border-ring focus-visible:ring-ring/50 block h-11 w-full min-w-0 rounded-md border bg-transparent px-3 text-base shadow-xs outline-none focus-visible:ring-[3px] md:h-9 md:text-sm";

/** The problem with a row's quantity, or null when it is a whole number in range. */
export function quantityProblem(value: string): string | null {
  const text = value.trim();
  if (!/^\d+$/.test(text)) return "Enter a whole number";
  const n = Number(text);
  if (n < 1) return "Quantity must be at least 1";
  if (n > INVENTORY_MAX_QUANTITY) return `Quantity can be at most ${INVENTORY_MAX_QUANTITY.toLocaleString("en-KE")}`;
  return null;
}

export function InventorySectionEditor({ spec, rows, onChange, describedBy }: InventorySectionEditorProps) {
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const focusAfterRender = useFocusAfterRender();
  const full = spec.maxItems > 0 && rows.length >= spec.maxItems;
  const touch = (key: string) => setTouched((prev) => new Set(prev).add(key));

  const update = (index: number, patch: Partial<InventoryRow>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const add = () => {
    const row: InventoryRow = { key: newRowKey("inventory"), item: "", quantity: "1", condition: "good", note: "" };
    focusAfterRender(`inventory-${row.key}-item`);
    onChange([...rows, row]);
  };

  const remove = (index: number) => {
    const next = rows.filter((_, i) => i !== index);
    const neighbour = next[index] ?? next[index - 1];
    focusAfterRender(neighbour ? `inventory-${neighbour.key}-item` : "inventory-add");
    onChange(next);
  };

  const move = (index: number, delta: -1 | 1) => {
    const next = moveRow(rows, index, delta);
    focusAfterRender(moveFocusTarget(`inventory-${rows[index].key}`, index + delta, next.length, delta));
    onChange(next);
  };

  return (
    <div className="space-y-3" aria-describedby={describedBy}>
      <div data-testid="dept-report-inventory">
        {rows.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
            No items yet. This section is optional.
          </p>
        ) : (
          <ol className="space-y-3">
            {rows.map((row, index) => {
              const position = index + 1;
              const prefix = `inventory-${row.key}`;
              const itemError = touched.has(`${row.key}:item`) && !row.item.trim() ? "Name the item or remove this row" : null;
              const qtyError = touched.has(`${row.key}:quantity`) ? quantityProblem(row.quantity) : null;
              return (
                <li key={row.key}>
                  <fieldset className="rounded-lg border bg-card p-3 shadow-xs">
                    <legend className="sr-only">Inventory item {position}</legend>
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 pt-2 text-sm font-semibold break-words">
                        {row.item.trim() || `Item ${position}`}
                      </p>
                      <RowControls
                        noun="inventory item"
                        position={position}
                        count={rows.length}
                        idPrefix={prefix}
                        onMove={(delta) => move(index, delta)}
                        onRemove={() => remove(index)}
                      />
                    </div>
                    <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,2fr)_6rem_8rem_minmax(0,2fr)]">
                      <div className="space-y-1">
                        <label htmlFor={`${prefix}-item`} className="text-xs font-medium text-muted-foreground">
                          <span className="sr-only">Inventory item {position} </span>Item
                        </label>
                        <Input
                          id={`${prefix}-item`}
                          value={row.item}
                          maxLength={INVENTORY_ITEM_MAX_CHARS}
                          autoComplete="off"
                          placeholder="e.g. Keyboard"
                          aria-invalid={itemError ? true : undefined}
                          aria-describedby={itemError ? `${prefix}-item-error` : undefined}
                          onChange={(e) => update(index, { item: e.target.value })}
                          onBlur={() => touch(`${row.key}:item`)}
                        />
                        {itemError ? (
                          <p id={`${prefix}-item-error`} role="alert" className="text-xs text-destructive">
                            {itemError}
                          </p>
                        ) : null}
                      </div>
                      <div className="space-y-1">
                        <label htmlFor={`${prefix}-quantity`} className="text-xs font-medium text-muted-foreground">
                          <span className="sr-only">Inventory item {position} </span>Quantity
                        </label>
                        <Input
                          id={`${prefix}-quantity`}
                          inputMode="numeric"
                          autoComplete="off"
                          value={row.quantity}
                          aria-invalid={qtyError ? true : undefined}
                          aria-describedby={qtyError ? `${prefix}-quantity-error` : undefined}
                          onChange={(e) => update(index, { quantity: e.target.value })}
                          onBlur={() => touch(`${row.key}:quantity`)}
                        />
                        {qtyError ? (
                          <p id={`${prefix}-quantity-error`} role="alert" className="text-xs text-destructive">
                            {qtyError}
                          </p>
                        ) : null}
                      </div>
                      <div className="space-y-1">
                        <label htmlFor={`${prefix}-condition`} className="text-xs font-medium text-muted-foreground">
                          <span className="sr-only">Inventory item {position} </span>Condition
                        </label>
                        <select
                          id={`${prefix}-condition`}
                          value={row.condition}
                          onChange={(e) => update(index, { condition: e.target.value as InventoryCondition })}
                          className={SELECT_CLASS}
                        >
                          {INVENTORY_CONDITIONS.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label htmlFor={`${prefix}-note`} className="text-xs font-medium text-muted-foreground">
                          <span className="sr-only">Inventory item {position} </span>Note
                        </label>
                        <Input
                          id={`${prefix}-note`}
                          value={row.note}
                          maxLength={INVENTORY_NOTE_MAX_CHARS}
                          autoComplete="off"
                          placeholder="Optional"
                          onChange={(e) => update(index, { note: e.target.value })}
                        />
                      </div>
                    </div>
                  </fieldset>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button id="inventory-add" type="button" variant="outline" size="mobile-sm" onClick={add} disabled={full}>
          <Plus aria-hidden="true" />
          Add item
        </Button>
        {full ? <p className="text-sm text-muted-foreground">An inventory can have at most {spec.maxItems} items.</p> : null}
      </div>
    </div>
  );
}
