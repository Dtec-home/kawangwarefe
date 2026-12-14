/**
 * Signed-in area: reads the `ui_look` cookie on the server so the first paint
 * already uses the person's look (ADR-0028, 02_CONTRACTS.md §2.4).
 */

import { cookies } from "next/headers";

import { UI_LOOK_COOKIE, parseUiLookCookie } from "@/lib/ui-look/cookie";
import { UiLookProvider } from "@/lib/ui-look/ui-look-provider";

export default async function DashboardGroupLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const initialLook = parseUiLookCookie(cookieStore.get(UI_LOOK_COOKIE)?.value);
  return <UiLookProvider initialLook={initialLook}>{children}</UiLookProvider>;
}
