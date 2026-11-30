Feature: A department leader records the inventory, and the Elder in charge signs
  The Building Fund leader lists what the department owns in the Inventory section;
  the preview and the Word download show it, and the report is signed by the
  Elder in charge. Plan: REPORTS_STATEMENT_WHATSAPP/01_SPRINT_PLAN.md (S1, US-1.1–US-1.3).

  Background:
    Given the church is set up with its departments and people
    And the admin has opened the reporting period "2026-2027" from "2026-07-01" to "2027-06-30" due "2027-07-31"

  Scenario: The leader records the inventory and downloads the report
    Given I am signed in as the dept_admin
    When I open Department Reports
    And I start the "Building Fund" report
    And I add the inventory item "Plastic chairs", quantity "40", condition "Fair", note "5 need repair"
    Then the report says it is saved
    When I reload the report
    Then the inventory lists "Plastic chairs" with quantity "40" and condition "fair"
    When I preview the report
    Then the preview's inventory shows "Plastic chairs", "40", "Fair"
    And the downloaded Word report has the inventory row "Plastic chairs", "40", "Fair", "5 need repair"
    And the downloaded Word report is signed by "Department leader" and "Elder in charge", not "Pastor"
