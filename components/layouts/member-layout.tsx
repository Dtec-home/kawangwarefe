"use client";

/**
 * The member frame: classic or new (UI revamp S4, ADR-0028), by the person's
 * look. Pages keep using <MemberLayout>; only the frame changes.
 *
 * Both shells are imported statically on purpose: loading them on demand cost
 * more JavaScript than it saved (measured in UI revamp S8).
 */

import { ClassicMemberLayout } from "@/components/layouts/classic-member/classic-member-layout";
import { NewMemberLayout } from "@/components/layouts/new-member/new-member-layout";
import { useUiLook } from "@/lib/ui-look/ui-look-provider";

interface Props {
  children: React.ReactNode;
}

export function MemberLayout({ children }: Props) {
  const { look } = useUiLook();
  return look === "new" ? <NewMemberLayout>{children}</NewMemberLayout> : <ClassicMemberLayout>{children}</ClassicMemberLayout>;
}
