"use client";

/**
 * Load + save a member's notification preferences.
 *
 * UI_REVAMP S7: saved on the server with the person's account, so the
 * choice follows them to every phone. This phone keeps a copy, used before
 * the server answers and if it cannot be reached; a server without the
 * preferences yet (an older backend) leaves the copy as the only store, as
 * before S7 (`onServer` is then false).
 */

import { useCallback, useState } from "react";
import { gql } from "@apollo/client";
import { useMutation, useQuery } from "@apollo/client/react";

import {
  NOTIFICATION_PREFERENCES_STORAGE_KEY,
  NotificationPreferences,
  defaultNotificationPreferences,
  notificationPreferencesSchema,
} from "@/lib/notifications/notification-preferences-schema";

const FIELDS = "announcements events devotionals contributionReminders";

export const MY_NOTIFICATION_PREFERENCES = gql`
  query MyNotificationPreferences {
    myNotificationPreferences { ${FIELDS} }
  }
`;

export const UPDATE_MY_NOTIFICATION_PREFERENCES = gql`
  mutation UpdateMyNotificationPreferences($input: NotificationPreferencesInput!) {
    updateMyNotificationPreferences(input: $input) { ${FIELDS} }
  }
`;

type ServerPreferences = { myNotificationPreferences: NotificationPreferences };

function readStoredPreferences(): NotificationPreferences {
  if (typeof window === "undefined") return defaultNotificationPreferences;
  try {
    const raw = window.localStorage.getItem(NOTIFICATION_PREFERENCES_STORAGE_KEY);
    if (!raw) return defaultNotificationPreferences;
    // `parse` applies per-field defaults for any missing keys.
    return notificationPreferencesSchema.parse(JSON.parse(raw));
  } catch {
    // Corrupt JSON or schema mismatch — fall back to safe defaults.
    return defaultNotificationPreferences;
  }
}

function keepCopy(value: NotificationPreferences) {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(NOTIFICATION_PREFERENCES_STORAGE_KEY, JSON.stringify(value));
  }
}

const pick = (value: NotificationPreferences): NotificationPreferences =>
  notificationPreferencesSchema.parse({
    announcements: value.announcements,
    events: value.events,
    devotionals: value.devotionals,
    contributionReminders: value.contributionReminders,
  });

export function useNotificationPreferences() {
  const [local, setLocal] = useState<NotificationPreferences>(readStoredPreferences);
  const { data, loading, error } = useQuery<ServerPreferences>(MY_NOTIFICATION_PREFERENCES, {
    fetchPolicy: "cache-and-network",
  });
  const [update, { loading: saving }] = useMutation<{ updateMyNotificationPreferences: NotificationPreferences }>(
    UPDATE_MY_NOTIFICATION_PREFERENCES,
  );

  const server = data?.myNotificationPreferences;
  const onServer = !!server;
  const preferences = server ? pick(server) : local;

  /** Save; resolves to where it was saved ("account" or "phone"). Throws when the server refuses. */
  const save = useCallback(
    async (next: NotificationPreferences): Promise<"account" | "phone"> => {
      const validated = notificationPreferencesSchema.parse(next);
      setLocal(validated);
      keepCopy(validated);
      if (!onServer && error) return "phone";
      const { data: saved } = await update({
        variables: { input: validated },
        refetchQueries: [{ query: MY_NOTIFICATION_PREFERENCES }],
      });
      if (saved?.updateMyNotificationPreferences) keepCopy(pick(saved.updateMyNotificationPreferences));
      return "account";
    },
    [onServer, error, update],
  );

  return { preferences, save, loading: loading && !server, saving, onServer };
}
