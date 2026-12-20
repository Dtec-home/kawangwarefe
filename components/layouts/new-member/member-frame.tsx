"use client";

/**
 * US-D4 (UI revamp S4): church pages (campaigns, events, sermons, news…)
 * open inside the member screens when a member on the new look is signed in.
 * Signed out, or on the classic look, they keep the public site's frame.
 * The landing navigation steps aside inside the frame.
 */

import { createContext, useContext } from "react";
import { usePathname } from "next/navigation";

import { HideGlobalFooter } from "@/components/layouts/hide-global-footer";
import { NewMemberLayout } from "@/components/layouts/new-member/new-member-layout";
import { useAuth } from "@/lib/auth/auth-context";
import { useUiLook } from "@/lib/ui-look/ui-look-provider";

/** Church pages drawn in the member frame. /contribute and /confirmation draw their own. */
export const FRAMED_CHURCH_PAGES = ["/campaigns", "/announcements", "/events", "/sermons", "/devotionals", "/about"];

const InMemberFrame = createContext(false);

/** True inside the member frame: the public site's own navigation should not draw. */
export function useInMemberFrame(): boolean {
  return useContext(InMemberFrame);
}

export function isFramedChurchPage(pathname: string): boolean {
  return FRAMED_CHURCH_PAGES.some((page) => pathname === page || pathname.startsWith(`${page}/`));
}

export function SignedInMemberFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const { isAuthenticated } = useAuth();
  const { look } = useUiLook();
  if (!isAuthenticated || look !== "new" || !isFramedChurchPage(pathname)) return <>{children}</>;
  return (
    <InMemberFrame.Provider value>
      <HideGlobalFooter />
      <NewMemberLayout>{children}</NewMemberLayout>
    </InMemberFrame.Provider>
  );
}
