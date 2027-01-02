/** Binding for expense_screens.feature: the real form through Apollo's MockedProvider, as the edit screen hosts it. */

import { defineFeature, loadFeature } from "jest-cucumber";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MockedProvider } from "@apollo/client/testing/react";
import { afterEach, vi } from "vitest";

const nav = vi.hoisted(() => ({ step: "1", push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }),
  usePathname: () => "/admin/expenses/7/edit",
  useSearchParams: () => new URLSearchParams({ step: nav.step }),
}));
vi.mock("@/lib/hooks/use-user-role", () => ({ useUserRole: () => ({ isStaff: true }) }));
const sent = vi.hoisted(() => vi.fn());
vi.mock("@apollo/client/react", async (original) => ({
  ...(await original<typeof import("@apollo/client/react")>()),
  useMutation: () => [
    async (options: unknown) => {
      sent(options);
      return { data: { createExpense: { success: true, message: "Sent", expense: { id: "7" } }, updateExpense: { success: true, message: "Sent" } } };
    },
    { loading: false },
  ],
}));

import type { Expense } from "@/components/expenses/expense";
import { ExpenseForm } from "@/components/expenses/expense-form";

const feature = loadFeature("./expense_screens.feature", { loadRelativePath: true });

function mount(step: string, change: Partial<Expense>) {
  nav.step = step;
  const expense = {
    id: "7", amount: "", expenseDate: "2026-12-30", payee: "Jane Plumber", status: "pending",
    category: { id: "1", name: "Building Fund" }, ...change,
  } as Expense;
  render(<MockedProvider mocks={[]}><ExpenseForm expense={expense} /></MockedProvider>);
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

defineFeature(feature, (test) => {
  test("A step is not passed until it is complete", ({ given, when, then, and }) => {
    given(/^I am on the "(.*)" screen$/, (name: string) => {
      mount("2", {});
      expect(screen.getByText(name)).toBeInTheDocument();
    });
    when("I press Next without an amount", () => fireEvent.click(screen.getByRole("button", { name: "Next" })));
    then(/^I see "(.*)"$/, (message: string) => expect(screen.getByRole("alert")).toHaveTextContent(message));
    and(/^I am still on step (\d)$/, (step: string) => {
      expect(nav.push).not.toHaveBeenCalled();
      expect(screen.getByText(new RegExp(`Step ${step} of 4`))).toBeInTheDocument();
    });
  });

  test("Everything is shown once more before it is sent", ({ given, when, then, and }) => {
    given(/^I am on the "(.*)" screen for KES (\d+) to "(.*)"$/, (name: string, amount: string, payee: string) => {
      mount("4", { amount, payee });
      expect(screen.getByText(name)).toBeInTheDocument();
      expect(screen.getByText("KES 2,500")).toBeInTheDocument();
      expect(screen.getByText(payee)).toBeInTheDocument();
    });
    then("nothing has been sent", () => expect(sent).not.toHaveBeenCalled());
    when(/^I press "(.*)"$/, (button: string) => fireEvent.click(screen.getByRole("button", { name: button })));
    then(/^the request for "(.*)" to "(.*)" is sent$/, async (amount: string, payee: string) => {
      await waitFor(() => expect(sent).toHaveBeenCalledTimes(1));
      expect(sent.mock.calls[0][0]).toMatchObject({ variables: { id: "7", amount, payee } });
    });
    and("I am taken to the expense's own screen", () => waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/admin/expenses/7")));
  });
});
