/**
 * UI revamp S5 shared building blocks (US-E1..E4): RowActions, FieldError,
 * the destructive confirm, ErrorState's Try again.
 */
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { RowActions } from "@/components/ui/row-actions";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { FieldError, fieldErrorProps } from "@/components/ui/field-error";
import { ErrorState } from "@/components/ui/error-state";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";

describe("RowActions", () => {
  it("is named for its row and opens the row's actions", async () => {
    const onEdit = vi.fn();
    render(
      <RowActions label="Youth Day">
        <DropdownMenuItem onClick={onEdit}>Edit</DropdownMenuItem>
      </RowActions>,
    );
    const trigger = screen.getByRole("button", { name: "More actions for Youth Day" });
    expect(trigger.className).toMatch(/size-11/); // 44 px on a phone
    await userEvent.click(trigger);
    await userEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
    expect(onEdit).toHaveBeenCalled();
  });
});

describe("FieldError", () => {
  it("shows the reason under the field and ties it to the field", () => {
    render(
      <>
        <label htmlFor="amount">Amount</label>
        <input id="amount" {...fieldErrorProps("amount-error", "Enter an amount")} />
        <FieldError id="amount-error" message="Enter an amount" />
      </>,
    );
    const field = screen.getByLabelText("Amount");
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAccessibleDescription("Enter an amount");
  });

  it("renders nothing and marks nothing without a message", () => {
    const { container } = render(<FieldError id="x" message={null} />);
    expect(container).toBeEmptyDOMElement();
    expect(fieldErrorProps("x", "")).toEqual({});
  });
});

function DeleteThing({ onDelete }: { onDelete: () => void }) {
  const { confirm, ConfirmDialog } = useConfirmDialog();
  return (
    <>
      <ConfirmDialog />
      <button
        onClick={async () => {
          if (await confirm({ title: "Delete Youth Day?", description: "This cannot be undone.", confirmText: "Delete", destructive: true })) onDelete();
        }}
      >
        Delete
      </button>
    </>
  );
}

describe("useConfirmDialog (US-E2)", () => {
  it("asks in the app's own dialog, says what will happen, and changes nothing on Cancel", async () => {
    const onDelete = vi.fn();
    render(<DeleteThing onDelete={onDelete} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("This cannot be undone.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("goes ahead on the red confirm button", async () => {
    const onDelete = vi.fn();
    render(<DeleteThing onDelete={onDelete} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const confirmButton = within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Delete" });
    expect(confirmButton.className).toMatch(/destructive/);
    await userEvent.click(confirmButton);
    await waitFor(() => expect(onDelete).toHaveBeenCalled());
  });
});

describe("ErrorState (US-E1)", () => {
  it("offers Try again and calls the retry", async () => {
    const retry = vi.fn().mockResolvedValue(undefined);
    render(<ErrorState title="We couldn't load this page" onRetry={retry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't load this page");
    await userEvent.click(screen.getByRole("button", { name: /Try again/ }));
    expect(retry).toHaveBeenCalled();
  });
});
