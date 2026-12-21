"use client";

import { Suspense } from "react";
import { Zap } from "lucide-react";

import { AdminLayout } from "@/components/layouts/admin-layout";
import { AdminProtectedRoute } from "@/components/auth/admin-protected-route";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/ui/page-header";
import { ReplayTourButton } from "@/components/help/ReplayTourButton";
import { useTour } from "@/hooks/use-tour";
import { ADMIN_MESSAGING_TOUR_CONFIG } from "@/lib/tours/configs/admin-messaging";
import { CampaignComposer } from "@/components/messaging/CampaignComposer";
import { TemplateManager } from "@/components/messaging/TemplateManager";
import { CampaignHistory } from "@/components/messaging/CampaignHistory";
import { QuickSendComposer } from "@/components/messaging/QuickSendComposer";
import { useUrlTab } from "@/hooks/use-url-tab";
import { useUiLook } from "@/lib/ui-look/ui-look-provider";

const MESSAGING_TABS = ["quick", "compose", "templates", "history"] as const;
type MessagingTab = (typeof MESSAGING_TABS)[number];

function MessagingContent() {
  const { start: startTour, isReady } = useTour({
    tourKey: "admin_messaging_v1",
    steps: ADMIN_MESSAGING_TOUR_CONFIG.steps || [],
    autoStart: true,
  });
  // S6 (US-E7): the tab keeps its place in the URL (?tab=history), in both looks.
  const [tab, setTab] = useUrlTab<MessagingTab>(MESSAGING_TABS, "quick");
  const isNew = useUiLook().look === "new";

  return (
    <div className="space-y-6">
      <div data-tour="messaging-header">
        <PageHeader
          title={isNew ? "Messages" : "Messaging"}
          actions={<ReplayTourButton onClick={() => startTour()} disabled={!isReady} />}
        />
      </div>

      <Tabs value={tab} onValueChange={(value) => setTab(value as MessagingTab)}>
        <TabsList data-tour="messaging-tabs">
          <TabsTrigger value="quick" className="gap-1.5">
            <Zap className="h-3.5 w-3.5" />
            Quick Send
          </TabsTrigger>
          <TabsTrigger value="compose" data-tour="messaging-tab-compose">New bulk SMS</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="history" data-tour="messaging-tab-history">{isNew ? "Sent messages" : "History"}</TabsTrigger>
        </TabsList>

        {/* Quick Send — write once, pick recipients, send */}
        <TabsContent value="quick">
          <Card data-tour="messaging-quick-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-warning" />
                Quick Send
              </CardTitle>
              <CardDescription>
                Write a message, select or type recipients, and send immediately.
                No template needed — messages are scheduled and delivered in the background.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <QuickSendComposer />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Full campaign composer with template + audience targeting */}
        <TabsContent value="compose">
          <Card>
            <CardHeader>
              <CardTitle>New bulk SMS</CardTitle>
              <CardDescription>
                Target a specific audience by department, group, or role, then send a
                saved template. Best for scheduled announcements to large groups.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CampaignComposer />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="templates">
          <Card>
            <CardHeader>
              <CardTitle>Message Templates</CardTitle>
            </CardHeader>
            <CardContent>
              <TemplateManager />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>Bulk SMS history</CardTitle>
            </CardHeader>
            <CardContent>
              <CampaignHistory />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function MessagingPage() {
  return (
    <AdminProtectedRoute requiredAccess="messaging">
      <AdminLayout>
        <Suspense>
          <MessagingContent />
        </Suspense>
      </AdminLayout>
    </AdminProtectedRoute>
  );
}
