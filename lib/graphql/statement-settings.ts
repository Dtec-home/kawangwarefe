/**
 * Cash statement settings (REPORTS_STATEMENT_WHATSAPP S2/S4).
 * Field names mirror church_BE api_schema/treasury_statement_settings_api.py.
 */

import { gql } from "@apollo/client";

export interface PurposeRef {
  id: string;
  name: string;
  departmentName: string;
}

export interface StatementColumnOrder {
  key: string;
  label: string;
  isTrust: boolean;
  /** In the saved order; false = follows in the default order. */
  placed: boolean;
}

export interface CashStatementSettings {
  lcbPurpose: PurposeRef | null;
  purposes: PurposeRef[];
  /** Every column that can be printed, in print order (trust first). */
  columnOrder: StatementColumnOrder[];
}

const SETTINGS_FIELDS = gql`
  fragment CashStatementSettingsFields on CashStatementSettingsType {
    lcbPurpose {
      id
      name
      departmentName
    }
    purposes {
      id
      name
      departmentName
    }
    columnOrder {
      key
      label
      isTrust
      placed
    }
  }
`;

export const GET_CASH_STATEMENT_SETTINGS = gql`
  query GetCashStatementSettings {
    cashStatementSettings {
      ...CashStatementSettingsFields
    }
  }
  ${SETTINGS_FIELDS}
`;

export interface CashStatementSettingsData {
  cashStatementSettings: CashStatementSettings;
}

export const SET_STATEMENT_LCB_PURPOSE = gql`
  mutation SetStatementLcbPurpose($purposeId: ID) {
    setStatementLcbPurpose(purposeId: $purposeId) {
      success
      message
      settings {
        ...CashStatementSettingsFields
      }
    }
  }
  ${SETTINGS_FIELDS}
`;

export interface CashStatementSettingsResult {
  success: boolean;
  message: string;
  settings: CashStatementSettings | null;
}

export interface SetStatementLcbPurposeData {
  setStatementLcbPurpose: CashStatementSettingsResult;
}

export interface SetStatementLcbPurposeVars {
  purposeId: string | null;
}

export const SET_STATEMENT_COLUMN_ORDER = gql`
  mutation SetStatementColumnOrder($keys: [String!]!) {
    setStatementColumnOrder(keys: $keys) {
      success
      message
      settings {
        ...CashStatementSettingsFields
      }
    }
  }
  ${SETTINGS_FIELDS}
`;

export interface SetStatementColumnOrderData {
  setStatementColumnOrder: CashStatementSettingsResult;
}

export interface SetStatementColumnOrderVars {
  keys: string[];
}
