/**
 * Public pages (UI revamp S4): the look provider, so a signed-in member on the
 * new look sees church pages inside the member frame (US-D4). The look is read
 * from the cookie in the browser, so these pages stay static: nothing here
 * changes for a signed-out visitor.
 */

import { SignedInMemberFrame } from "@/components/layouts/new-member/member-frame";
import { UiLookProvider } from "@/lib/ui-look/ui-look-provider";

export default function PublicGroupLayout({ children }: { children: React.ReactNode }) {
  return (
    <UiLookProvider>
      <SignedInMemberFrame>{children}</SignedInMemberFrame>
    </UiLookProvider>
  );
}
