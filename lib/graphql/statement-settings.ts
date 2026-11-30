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

export interface CashStatementSettings {
  lcbPurpose: PurposeRef | null;
  purposes: PurposeRef[];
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
