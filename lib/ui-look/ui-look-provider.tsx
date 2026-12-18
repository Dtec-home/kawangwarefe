"use client";

/**
 * Which look this person sees (ADR-0028).
 *
 * First paint uses the `ui_look` cookie (read on the server by the dashboard
 * layout and passed in as `initialLook`), so there is no flash. Once signed in,
 * the server's answer (`uiLook`) wins: if it differs (changed on another
 * device, or the admin default moved), the look switches and the cookie is
 * rewritten. If the server can't be reached, the cookie's look stays.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery } from "@apollo/client/react";

import { useAuth } from "@/lib/auth/auth-context";
import { readUiLookCookie, writeUiLookCookie } from "./cookie";
import {
  GET_UI_LOOK,
  SEND_UI_FEEDBACK,
  SET_UI_LOOK,
  SNOOZE_UI_BANNER,
  type GetUiLookData,
  type SetUiLookData,
  type SnoozeUiBannerData,
  type UiFeedbackInput,
  type UiLookStateData,
} from "./graphql";
import { DEFAULT_UI_LOOK, lookFromEnum, lookToEnum, type UiLook } from "./types";

export interface UiLookContextValue {
  /** The look to draw now. */
  look: UiLook;
  /** The person's own choice, or null when following the church default. */
  chosen: UiLook | null;
  /** False when an admin has fixed one look for everybody. */
  canChoose: boolean;
  /** Offer the "Try the new look" banner. */
  showBanner: boolean;
  /** True once the server has answered (or there is no signed-in user). */
  confirmed: boolean;
  setLook: (look: UiLook) => Promise<void>;
  snoozeBanner: (days?: number) => Promise<void>;
  sendFeedback: (input: UiFeedbackInput) => Promise<boolean>;
}

const noop = async () => {};

const FALLBACK: UiLookContextValue = {
  look: DEFAULT_UI_LOOK,
  chosen: null,
  canChoose: false,
  showBanner: false,
  confirmed: false,
  setLook: noop,
  snoozeBanner: noop,
  sendFeedback: async () => false,
};

const UiLookContext = createContext<UiLookContextValue>(FALLBACK);

interface ServerState {
  look: UiLook;
  chosen: UiLook | null;
  canChoose: boolean;
  showBanner: boolean;
}

function fromServer(data: UiLookStateData | undefined): ServerState | null {
  if (!data) return null;
  return {
    look: lookFromEnum(data.look) ?? DEFAULT_UI_LOOK,
    chosen: lookFromEnum(data.chosen),
    canChoose: data.canChoose,
    showBanner: data.showBanner,
  };
}

export function UiLookProvider({ initialLook, children }: { initialLook?: UiLook | null; children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [cookieLook] = useState<UiLook>(() => initialLook ?? readUiLookCookie() ?? DEFAULT_UI_LOOK);

  const { data } = useQuery<GetUiLookData>(GET_UI_LOOK, {
    skip: !isAuthenticated,
    fetchPolicy: "cache-and-network",
    errorPolicy: "ignore",
  });
  // A change made here goes straight into the cached `uiLook` answer, so every
  // reader of the look moves at once.
  const [setUiLookMutation] = useMutation<SetUiLookData>(SET_UI_LOOK, {
    update(cache, { data: result }) {
      if (result?.setUiLook) cache.writeQuery<GetUiLookData>({ query: GET_UI_LOOK, data: { uiLook: result.setUiLook } });
    },
  });
  const [snoozeMutation] = useMutation<SnoozeUiBannerData>(SNOOZE_UI_BANNER, {
    update(cache, { data: result }) {
      if (result?.snoozeUiBanner) cache.writeQuery<GetUiLookData>({ query: GET_UI_LOOK, data: { uiLook: result.snoozeUiBanner } });
    },
  });
  const [feedbackMutation] = useMutation<{ sendUiFeedback: boolean }>(SEND_UI_FEEDBACK);

  const fromQuery = useMemo(() => fromServer(data?.uiLook), [data]);
  const server = fromQuery;
  const look = server?.look ?? cookieLook;

  // Mark the page with its look (styling hooks and tests read data-ui-look).
  useEffect(() => {
    document.documentElement.dataset.uiLook = look;
  }, [look]);

  // Keep the cookie in step with what the server says, for the next first paint.
  useEffect(() => {
    if (server && server.look !== readUiLookCookie()) writeUiLookCookie(server.look);
  }, [server]);

  const setLook = useCallback(
    async (next: UiLook) => {
      const result = await setUiLookMutation({ variables: { look: lookToEnum(next) } });
      const state = fromServer(result.data?.setUiLook);
      if (state) writeUiLookCookie(state.look);
    },
    [setUiLookMutation],
  );

  const snoozeBanner = useCallback(
    async (days?: number) => {
      await snoozeMutation({ variables: days === undefined ? {} : { days } });
    },
    [snoozeMutation],
  );

  const sendFeedback = useCallback(
    async (input: UiFeedbackInput) => {
      const result = await feedbackMutation({ variables: { input } });
      return !!result.data?.sendUiFeedback;
    },
    [feedbackMutation],
  );

  const value = useMemo<UiLookContextValue>(
    () => ({
      look,
      chosen: server?.chosen ?? null,
      canChoose: server?.canChoose ?? false,
      showBanner: server?.showBanner ?? false,
      confirmed: !isAuthenticated || !!server,
      setLook,
      snoozeBanner,
      sendFeedback,
    }),
    [look, server, isAuthenticated, setLook, snoozeBanner, sendFeedback],
  );

  return <UiLookContext.Provider value={value}>{children}</UiLookContext.Provider>;
}

/** The current look and how to change it. Outside the provider: classic, unchangeable. */
export function useUiLook(): UiLookContextValue {
  return useContext(UiLookContext);
}

/** Draw one thing in the classic look and another in the new look. */
export function ByLook({ classic, new: newLook }: { classic: ReactNode; new: ReactNode }) {
  const { look } = useUiLook();
  return <>{look === "new" ? newLook : classic}</>;
}
