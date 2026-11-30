/**
 * S5: drive the backend's fake gateway session (church_BE e2e_support,
 * POST /e2e/whatsapp-session/) — the church phone's side of linking.
 */

import { APIRequestContext, expect } from "@playwright/test";
import { BACKEND_URL } from "./backend";

export async function setGatewaySession(request: APIRequestContext, state: string, phone = "") {
  const response = await request.post(`${BACKEND_URL}/e2e/whatsapp-session/`, { data: { state, phone } });
  expect(response.ok(), await response.text()).toBeTruthy();
}
