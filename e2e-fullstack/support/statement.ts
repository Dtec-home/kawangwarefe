/**
 * Cash statement settings journeys (REPORTS_STATEMENT_WHATSAPP S2–S4):
 * set-up through the real GraphQL API as the admin, and today's Nairobi date.
 */

import { expect } from "@playwright/test";
import { Backend } from "./backend";
import { tokenOf } from "./campaigns";
import { World } from "./fixtures";

async function gqlOk(backend: Backend, query: string, variables: Record<string, unknown>, token: string) {
  const result = await backend.graphql(query, variables, token);
  expect(result.errors, JSON.stringify(result.errors)).toBeFalsy();
  return result.data;
}

function departmentId(world: World, name: string): string {
  const found = Object.values(world.seed!.departments).find((d) => d.name === name);
  if (!found) throw new Error(`no seeded department "${name}"`);
  return String(found.id);
}

export async function markTrustFund(backend: Backend, world: World, name: string) {
  const admin = await tokenOf(backend, world, "admin");
  const data = await gqlOk(
    backend,
    `mutation($id: ID!) { updateCategory(categoryId: $id, isTrustFund: true) { success message } }`,
    { id: departmentId(world, name) },
    admin,
  );
  expect(data.updateCategory.success, data.updateCategory.message).toBe(true);
}

export async function addPurpose(backend: Backend, world: World, department: string, purpose: string) {
  const admin = await tokenOf(backend, world, "admin");
  const data = await gqlOk(
    backend,
    `mutation($id: ID!, $name: String!) { createDepartmentPurpose(categoryId: $id, name: $name, code: $name) { success message } }`,
    { id: departmentId(world, department), name: purpose },
    admin,
  );
  expect(data.createDepartmentPurpose.success, data.createDepartmentPurpose.message).toBe(true);
}

/** YYYY-MM-DD in Nairobi, `daysAgo` days before today. */
export function nairobiDate(daysAgo = 0): string {
  const now = new Date(Date.now() - daysAgo * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
