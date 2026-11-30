/**
 * Web binding for `department-reports/report_inventory.feature` (S1).
 * Drives ReportEditorView with an autosave spy and the read-only ReportPreview.
 */

import { defineFeature, loadFeature } from "jest-cucumber";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, vi } from "vitest";

import { ReportEditorView, type EditorDraftApi } from "@/components/department-reports/editor/report-editor";
import { ReportPreview } from "@/components/department-reports/report-preview";
import type { InventoryCondition } from "@/lib/department-reports/types";

import { SERVER_SPECS, report as makeReport } from "../../components/department-reports/editor/fixtures";

const feature = loadFeature("./report_inventory.feature", { loadRelativePath: true });

afterEach(cleanup);

defineFeature(feature, (test) => {
  test("The leader lists what the department owns (US-1.1)", ({ given, when, and, then }) => {
    let draft: EditorDraftApi;

    given("the leader is editing a freshly started report", () => {
      draft = { saveSection: vi.fn(), flush: vi.fn(async () => undefined), status: "idle", hasUnsaved: false };
      render(
        <ReportEditorView
          report={makeReport()}
          specs={SERVER_SPECS}
          draft={draft}
          onCarryForward={vi.fn(async () => null)}
          onSubmit={vi.fn(async () => null)}
        />,
      );
    });

    when("the leader opens the Inventory section", () => {
      fireEvent.click(within(screen.getByTestId("dept-report-stepper")).getByRole("button", { name: "Inventory" }));
      expect(screen.getByRole("heading", { level: 2, name: "Inventory" })).toBeInTheDocument();
    });

    and(/^the leader adds the item "(.*)" with quantity "(.*)" in "(.*)" condition$/, (item: string, qty: string, condition: string) => {
      fireEvent.click(screen.getByRole("button", { name: "Add item" }));
      fireEvent.change(screen.getByLabelText("Inventory item 1 Item"), { target: { value: item } });
      fireEvent.change(screen.getByLabelText("Inventory item 1 Quantity"), { target: { value: qty } });
      fireEvent.change(screen.getByLabelText("Inventory item 1 Condition"), { target: { value: condition } });
    });

    then(/^the inventory saved is "(.*)"$/, (expected: string) => {
      const [item, quantity, condition] = expected.split(", ");
      expect(draft.saveSection).toHaveBeenLastCalledWith("inventory", [
        { item, quantity: Number(quantity), condition, note: "" },
      ]);
    });
  });

  test("The preview shows the inventory table (US-1.2)", ({ given, when, then, and }) => {
    let inventory: { item: string; quantity: number; condition: InventoryCondition }[] = [];

    given(
      /^a draft report with the inventory item "(.*)" quantity (\d+) in "(.*)" condition$/,
      (item: string, quantity: string, condition: string) => {
        inventory = [{ item, quantity: Number(quantity), condition: condition as InventoryCondition }];
      },
    );

    when("the leader previews the report", () => {
      render(
        <ReportPreview
          report={makeReport({ inventoryItems: inventory.map((r, i) => ({ id: String(i + 1), order: i, note: "", ...r })) })}
          specs={SERVER_SPECS}
        />,
      );
    });

    then(/^section "(.*)" shows the row "(.*)" "(.*)" "(.*)"$/, (heading: string, item: string, qty: string, condition: string) => {
      const section = screen.getByRole("heading", { level: 3, name: heading }).closest("section")!;
      const rows = within(section).getAllByRole("row").map((r) => Array.from(r.cells).map((c) => c.textContent));
      expect(rows).toContainEqual([item, qty, condition, ""]);
    });

    and(/^the last section is "(.*)"$/, (heading: string) => {
      const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
      expect(headings.at(-1)).toBe(heading);
    });
  });
});
