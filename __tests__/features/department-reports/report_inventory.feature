@web
Feature: A department leader records the department's inventory (S1)
  Plan: REPORTS_STATEMENT_WHATSAPP/01_SPRINT_PLAN.md — US-1.1 and US-1.2.
  The Inventory section sits between the Financial Statement and the Conclusion,
  is optional, and reads like the PDF in the preview.

  Scenario: The leader lists what the department owns (US-1.1)
    Given the leader is editing a freshly started report
    When the leader opens the Inventory section
    And the leader adds the item "Plastic chairs" with quantity "40" in "fair" condition
    Then the inventory saved is "Plastic chairs, 40, fair"

  Scenario: The preview shows the inventory table (US-1.2)
    Given a draft report with the inventory item "Keyboard" quantity 1 in "good" condition
    When the leader previews the report
    Then section "8. Inventory" shows the row "Keyboard" "1" "Good"
    And the last section is "9. Conclusion"
