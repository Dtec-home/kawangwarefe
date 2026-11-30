/**
 * The church WhatsApp number's linked-device session (S5, ADR-0022):
 * `api_schema/whatsapp_session_api.py`. Admins only.
 */

import { gql } from "@apollo/client";

export type WhatsAppSessionState =
  | "starting"
  | "qr"
  | "authenticating"
  | "ready"
  | "disconnected"
  | "unreachable";

export interface WhatsAppSession {
  state: WhatsAppSessionState;
  /** A PNG data URL, only while waiting for a scan. A login credential: never log it. */
  qrDataUrl: string | null;
  phone: string | null;
  pushName: string | null;
  since: string | null;
  gatewayReachable: boolean;
}

export const GET_WHATSAPP_SESSION = gql`
  query GetWhatsappSession {
    whatsappSession {
      state
      qrDataUrl
      phone
      pushName
      since
      gatewayReachable
    }
  }
`;

export interface WhatsappSessionData {
  whatsappSession: WhatsAppSession;
}

export const LOGOUT_WHATSAPP = gql`
  mutation LogoutWhatsapp {
    logoutWhatsapp {
      success
      message
    }
  }
`;

export const RELINK_WHATSAPP = gql`
  mutation RelinkWhatsapp {
    relinkWhatsapp {
      success
      message
    }
  }
`;

export interface LogoutWhatsappData {
  logoutWhatsapp: { success: boolean; message: string };
}

export interface RelinkWhatsappData {
  relinkWhatsapp: { success: boolean; message: string };
}

/** States in which the page polls fast (the QR changes, or linking is in progress). */
export const FAST_POLL_STATES: ReadonlySet<WhatsAppSessionState> = new Set(["starting", "qr", "authenticating"]);
export const FAST_POLL_MS = 3_000;
export const SLOW_POLL_MS = 30_000;
