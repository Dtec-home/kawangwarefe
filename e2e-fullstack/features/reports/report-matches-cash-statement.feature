Feature: The contribution report and the Cash Statement agree for the same days
  A treasurer who picks the same days in the simple contribution report and in
  the Cash Statement gets the same money. The end day is counted in full.
  (Regression, INVESTIGATIONS/2026-11-29: a 25-31 Oct report lost all of 31 Oct.)

  Background:
    Given the church is set up with its departments and people
    And the member gives 2500 by Pay Bill with the account "TITHE"
    And the member gives 700 by Pay Bill with the account "OFFER"

  Scenario: A custom report for today totals what today's Cash Statement totals
    Given I am signed in as the treasurer
    When the treasurer downloads the Cash Statement for today as Excel
    And the treasurer downloads a custom contribution report from today to today as Excel
    Then the Cash Statement totals 3200
    And the contribution report total shows "KES 3,200.00"
    And the contribution report lists 2 gifts dated today in Nairobi time
    And no request left the machine
