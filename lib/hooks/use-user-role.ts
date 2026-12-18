/**
 * useUserRole Hook
 *
 * Hook for getting current user's role and permissions
 * Used to determine navigation access and UI rendering
 */

"use client";

import { useQuery } from "@apollo/client/react";
import { gql } from "@apollo/client";
import {
  canAccessAdminFor,
  canAccessContentFor,
  canAccessFeatureFor,
  isPureClerkFor,
  isPureRecorderFor,
} from "@/lib/navigation/role-access";

export const GET_CURRENT_USER_ROLE = gql`
  query GetCurrentUserRole {
    currentUserRole {
      isAuthenticated
      isStaff
      isCategoryAdmin
      isGroupAdmin
      isContentAdmin
      canSendBulkMessage
      isRecorder
      canVoidReceipts
      isAdmin
      isTreasurer
      isClerk
      adminCategoryIds
      ledDepartmentIds
      writesReports
      adminGroupNames
      adminCategories {
        id
        name
        code
        description
      }
    }
  }
`;

interface Category {
  id: string;
  name: string;
  code: string;
  description: string;
}

interface UserRoleInfo {
  isAuthenticated: boolean;
  isStaff: boolean;
  isCategoryAdmin: boolean;
  isGroupAdmin: boolean;
  isContentAdmin: boolean;
  canSendBulkMessage: boolean;
  /** Holds the `recorder` role (T2.1). May also be staff. */
  isRecorder: boolean;
  /** Admin or treasurer — may void receipts / approve void requests. */
  canVoidReceipts: boolean;
  /** Holds the `admin` role. */
  isAdmin: boolean;
  /** Holds the `treasurer` role. */
  isTreasurer: boolean;
  /**
   * Holds the `clerk` role (R4): reads every yearly department report, no
   * money. Optional only so older mocks without the field still type-check.
   */
  isClerk?: boolean;
  adminCategoryIds: string[];
  adminGroupNames: string[];
  adminCategories: Category[];
  /**
   * Departments the user leads (CategoryAdmin ∪ DepartmentAdminScope, D1).
   * Optional only so older mocks without the field still type-check.
   */
  ledDepartmentIds?: string[];
  /** ADR-0024: named writer of a department report in the open period. */
  writesReports?: boolean;
}

/** Every feature key understood by `canAccessFeature`. */
export type AdminFeature =
  | "members"
  | "member-merge"
  | "family-links"
  | "reports"
  | "category-admins"
  | "categories"
  | "groups"
  | "contributions"
  | "overview"
  | "c2b-transactions"
  | "content"
  | "messaging"
  | "prayers"
  | "expenses"
  | "leaders"
  | "record"
  | "catch-up-windows"
  | "collection-sessions"
  | "receipts"
  | "campaigns"
  | "pledges"
  | "department-reports";

interface UserRoleData {
  currentUserRole: UserRoleInfo;
}

/**
 * Hook to get the current user's role and permissions
 */
export function useUserRole() {
  const { data, loading, error, refetch } = useQuery<UserRoleData>(
    GET_CURRENT_USER_ROLE,
    {
      fetchPolicy: "cache-first",
      errorPolicy: "ignore",
    }
  );

  const roleInfo = data?.currentUserRole;

  return {
    // Loading state
    loading,
    error,
    refetch,

    // Authentication
    isAuthenticated: roleInfo?.isAuthenticated ?? false,

    // Role flags
    isStaff: roleInfo?.isStaff ?? false,
    isCategoryAdmin: roleInfo?.isCategoryAdmin ?? false,
    isGroupAdmin: roleInfo?.isGroupAdmin ?? false,
    isContentAdmin: roleInfo?.isContentAdmin ?? false,
    canSendBulkMessage: roleInfo?.canSendBulkMessage ?? false,
    isRecorder: roleInfo?.isRecorder ?? false,
    canVoidReceipts: roleInfo?.canVoidReceipts ?? false,
    isAdmin: roleInfo?.isAdmin ?? false,
    isTreasurer: roleInfo?.isTreasurer ?? false,
    isClerk: roleInfo?.isClerk ?? false,

    // Treasurer or admin: may change the treasury books (opening balance,
    // remittances). Pastors are staff but read-only here.
    canManageBooks: !!(roleInfo?.isAdmin || roleInfo?.isTreasurer),

    // A recorder without staff rights: confined to the /record workspace
    // (plus their own member area). Server-side checks are authoritative.
    isPureRecorder: isPureRecorderFor(roleInfo),

    // A clerk who is nothing else (R4): sees Department Reports only and lands
    // there after login. A clerk who also leads a department is not "pure".
    isPureClerk: isPureClerkFor(roleInfo),

    // Combined check: can access admin panel
    canAccessAdmin: canAccessAdminFor(roleInfo),

    // Can access content management
    canAccessContent: canAccessContentFor(roleInfo),

    // Full admin (can see everything)
    isFullAdmin: roleInfo?.isStaff ?? false,

    // Category admin specific data
    adminCategoryIds: roleInfo?.adminCategoryIds ?? [],
    adminGroupNames: roleInfo?.adminGroupNames ?? [],
    adminCategories: roleInfo?.adminCategories ?? [],
    ledDepartmentIds: roleInfo?.ledDepartmentIds ?? [],
    writesReports: roleInfo?.writesReports ?? false,

    // Helper: check if user can access a specific admin feature
    canAccessFeature: (feature: AdminFeature) => canAccessFeatureFor(roleInfo, feature),

    // Raw data
    roleInfo,
  };
}

export type { UserRoleInfo, Category };
