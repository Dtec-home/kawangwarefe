import type { HelpArticle } from "../types";

export const ADMIN_EXPENSES_ARTICLE: HelpArticle = {
  slug: "admin-expenses",
  title: "Using the Expenses page",
  category: "Expenses",
  roles: ["admin"],
  relatedRoute: "/admin/expenses",
  relatedTourKey: "admin_expenses_v1",
  body: `The Expenses page (Admin → Expenses) lists money requested, approved, and paid out of church funds, 20 at a time. Press an expense to open it.

**Requesting an expense**
If you're staff or a department (category) admin, press "Request Expense". The form has four short screens:

1. What it is for: the fund, an optional purpose or campaign, and a description.
2. Who and how much: the payee, the amount (KES) and the date.
3. How to pay: by hand, or through KCB to a bank account or a mobile number, with an optional reference and a link to the receipt.
4. Check: read it all once more, then submit.

Next and Back move between the screens, and nothing is saved until the last one. Staff also see "This money has already been spent" on the third screen, for logging a past payment without a second approval.

**Status**
Each expense shows one status: Requested, Approved, Disbursing, Paid, or Voided. Press a status above the list to see only those. "Disbursing" means KCB has the payment; the page checks for the result every few seconds.

**An expense's own screen**
It shows the details, who requested, approved and paid it, and the last KCB attempt if there was one. The buttons (Approve, Mark Paid, Disburse via KCB, Edit, Void or Cancel request) depend on your role and the status. Approving, marking paid and disbursing all ask you to confirm first.

**Editing and voiding**
Only an expense that is still Requested can be edited, and its fund can't be changed. Void (staff) or Cancel request (your own pending request) both need a reason.

**Filtering**
Filters opens the fund and the From and To dates. The total above the list covers everything that matches, not only the page you are on.`,
};
