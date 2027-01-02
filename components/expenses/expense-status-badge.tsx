import { Loader2 } from "lucide-react";

import { StatusBadge } from "@/components/ui/status-badge";
import { statusLabel, statusVariant } from "./expense";

export function ExpenseStatusBadge({ status }: { status: string }) {
  return (
    <StatusBadge variant={statusVariant(status)}>
      {status === "disbursing" && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
      {statusLabel(status)}
    </StatusBadge>
  );
}
