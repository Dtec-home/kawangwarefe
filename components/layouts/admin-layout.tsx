"use client";

/**
 * The admin area's frame. Classic or new, by the person's look (ADR-0028);
 * classic until they choose otherwise. Every admin page wraps itself in this.
 *
 * Both shells are imported statically on purpose. UI revamp S8 measured loading
 * each on demand (next/dynamic): Turbopack then copied shared code into the shell
 * chunks and pages loaded 45-120 KB more JavaScript, for a shell of a few KB.
 * See UI_REVAMP/01_SPRINT_PLAN.md S8.
 */

import { ClassicAdminLayout } from "@/components/layouts/classic-admin/classic-admin-layout";
import { NewAdminLayout } from "@/components/layouts/new-admin/new-admin-layout";
import { useUiLook } from "@/lib/ui-look/ui-look-provider";

interface Props {
  children: React.ReactNode;
}

export function AdminLayout({ children }: Props) {
  const { look } = useUiLook();
  return look === "new" ? <NewAdminLayout>{children}</NewAdminLayout> : <ClassicAdminLayout>{children}</ClassicAdminLayout>;
}
