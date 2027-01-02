/**
 * Admin Expenses Tour
 * Route: /admin/expenses
 *
 * Walks a staff/admin (or department admin) user through the expenses
 * list: the total, the status and other filters, and opening an expense. Deliberately limited to observable UI mechanics — not the
 * underlying approval or KCB disbursement architecture.
 */

import { createTourConfig } from "../tour-configs";

export const ADMIN_EXPENSES_TOUR_CONFIG = createTourConfig([
  {
    element: '[data-tour="expenses-header"]',
    title: "Expenses",
    description:
      "Track money requested, approved, and paid out of church funds. Staff and department admins can raise a new Request Expense from here.",
    side: "bottom",
  },
  {
    element: '[data-tour="expenses-summary"]',
    title: "Approved and paid",
    description:
      "The total of the expenses you are looking at that are approved, being sent or paid: money already taken off the funds.",
    side: "bottom",
  },
  {
    element: '[data-tour="expenses-filters"]',
    title: "Filter Expenses",
    description:
      "Press a status to see only those expenses. Filters opens the fund and the dates.",
    side: "bottom",
  },
  {
    element: '[data-tour="expenses-table"]',
    title: "Open an expense",
    description:
      "Press a row to open that expense. Its screen shows who requested, approved and paid it, and the buttons you may use: Approve, Mark Paid, Disburse via KCB, Edit, Cancel or Void.",
    side: "top",
  },
]);
