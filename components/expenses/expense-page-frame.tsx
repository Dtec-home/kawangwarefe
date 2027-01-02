import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { AdminLayout } from "@/components/layouts/admin-layout";

/** The frame of a screen under Expenses: the way back, a title, the content. */
export function ExpensePageFrame({
  backHref,
  backLabel,
  title,
  children,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <AdminLayout>
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div>
          <Link
            href={backHref}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            {backLabel}
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        </div>
        {children}
      </div>
    </AdminLayout>
  );
}
