/**
 * Notification Preferences Page (Wave 1 / member parity).
 *
 * Per-channel notification toggles — the web counterpart of the mobile app's
 * notification settings. No member-preferences mutation exists in
 * lib/graphql/, so preferences persist to localStorage via
 * `useNotificationPreferences`. The form is driven by react-hook-form with a
 * Zod resolver over the shared schema.
 */

"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";

import { ProtectedRoute } from "@/components/auth/protected-route";
import { MemberLayout } from "@/components/layouts/member-layout";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Info } from "lucide-react";
import { useNotificationPreferences } from "@/lib/hooks/use-notification-preferences";
import {
  NOTIFICATION_CHANNELS,
  NotificationPreferences,
  notificationPreferencesSchema,
} from "@/lib/notifications/notification-preferences-schema";
import { useTour } from "@/hooks/use-tour";
import { PROFILE_NOTIFICATIONS_TOUR_CONFIG } from "@/lib/tours/configs/profile-notifications";
import { ReplayTourButton } from "@/components/help/ReplayTourButton";
import { WhatsAppTaggingCard } from "@/components/whatsapp-posts/whatsapp-tagging-card";

function NotificationPreferencesContent() {
  const { preferences, save } = useNotificationPreferences();
  const { start: startNotificationsTour, isReady: isNotificationsTourReady } = useTour({
    tourKey: "profile_notifications_v1",
    steps: PROFILE_NOTIFICATIONS_TOUR_CONFIG.steps || [],
    autoStart: false,
  });

  // The hook reads stored prefs via a lazy initialiser, so `preferences` is
  // already correct on first client render — seed the form directly.
  //
  // The schema's `.default(true)` channels make the resolver's *input* type
  // (field values) optional while its *output* type (submitted values) stays
  // required, so useForm is given both: input as the field-values type and
  // NotificationPreferences as the transformed-values type.
  const { control, handleSubmit, formState } = useForm<
    z.input<typeof notificationPreferencesSchema>,
    unknown,
    NotificationPreferences
  >({
    resolver: zodResolver(notificationPreferencesSchema),
    defaultValues: preferences,
  });

  const onSubmit = (values: NotificationPreferences) => {
    save(values);
    toast.success("Saved on this phone");
  };

  return (
    <div className="max-w-2xl mx-auto py-6 space-y-6">
      <Card>
        <CardHeader data-tour="notifications-header">
          <CardTitle>Notification Preferences</CardTitle>
          <CardDescription>
            Choose which updates you&apos;d like to receive.
          </CardDescription>
          <CardAction>
            <ReplayTourButton
              onClick={() => startNotificationsTour()}
              disabled={!isNotificationsTourReady}
            />
          </CardAction>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Hotfix lane H: nothing on the server reads these switches yet
              (UI_REVAMP S7 saves them on the server). Say so plainly, so a
              member doesn't think they turned off SMS or WhatsApp messages. */}
          <Alert data-testid="notifications-device-only">
            <Info aria-hidden />
            <AlertTitle>Saved on this phone only, for now</AlertTitle>
            <AlertDescription>
              These switches don&apos;t yet change the SMS or WhatsApp messages
              the church sends you, such as receipts. To stop those, please
              ask the church office.
            </AlertDescription>
          </Alert>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <ul data-tour="notifications-channels" className="divide-y divide-border">
              {NOTIFICATION_CHANNELS.map((channel) => (
                <li
                  key={channel.key}
                  className="flex items-center justify-between gap-4 py-4"
                >
                  <div className="space-y-0.5">
                    <Label htmlFor={`pref-${channel.key}`}>
                      {channel.label}
                    </Label>
                    <p className="text-sm text-muted-foreground">
                      {channel.description}
                    </p>
                  </div>
                  <Controller
                    control={control}
                    name={channel.key}
                    render={({ field }) => (
                      <Switch
                        id={`pref-${channel.key}`}
                        aria-label={channel.label}
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    )}
                  />
                </li>
              ))}
            </ul>

            <div className="flex justify-end">
              <Button type="submit" disabled={formState.isSubmitting}>
                {formState.isSubmitting ? "Saving…" : "Save preferences"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* WA-2 (US-21): tagging in WhatsApp group thank-yous, saved on the server. */}
      <WhatsAppTaggingCard />
    </div>
  );
}

export default function NotificationPreferencesPage() {
  return (
    <ProtectedRoute>
      <MemberLayout>
        <NotificationPreferencesContent />
      </MemberLayout>
    </ProtectedRoute>
  );
}
