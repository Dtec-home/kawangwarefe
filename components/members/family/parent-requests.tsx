"use client";

/** Parents asking to add a second parent to their child (ADR-0026): approve or reject. */

import { useMutation, useQuery } from "@apollo/client/react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  DECIDE_PARENT_LINK_REQUEST,
  PARENT_LINK_REQUESTS,
} from "@/lib/graphql/family";

export function ParentRequests() {
  const { data, refetch } = useQuery(PARENT_LINK_REQUESTS, { fetchPolicy: "network-only" });
  const [decide, { loading }] = useMutation(DECIDE_PARENT_LINK_REQUEST);
  const requests = data?.parentLinkRequests ?? [];

  const act = async (id: string, approve: boolean) => {
    try {
      const { data: resp } = await decide({ variables: { id, approve } });
      const result = resp?.decideParentLinkRequest;
      if (result?.success) toast.success(approve ? "Parent added" : "Request rejected");
      else toast.error(result?.message ?? "Could not save");
      await refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    }
  };

  if (requests.length === 0) {
    return <p className="text-sm text-muted-foreground">No requests waiting.</p>;
  }
  return (
    <ul className="divide-y" aria-label="Second-parent requests">
      {requests.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
          <p className="text-sm">
            <span className="font-medium">{r.requestedBy.fullName}</span> asks to add{" "}
            <span className="font-medium">{r.parent.fullName}</span> (#{r.parent.memberNumber}) as {r.relationship} of{" "}
            <span className="font-medium">{r.child.fullName}</span>
          </p>
          <div className="flex gap-2">
            <Button size="sm" disabled={loading} onClick={() => act(r.id, true)}>
              Approve
            </Button>
            <Button size="sm" variant="outline" disabled={loading} onClick={() => act(r.id, false)}>
              Reject
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
