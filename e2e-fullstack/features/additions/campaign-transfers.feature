Feature: A transfer counts on the receiving campaign as one line
  ADR-0025: money moved from one fund to another counts on the campaign of
  the receiving department, as one line from the source fund, once approved.
  Plan: FAMILY_GIVING/01_SPRINT_PLAN.md (S2).

  Background:
    Given the church is set up with its departments and people
    And the member gives 5000 by Pay Bill with the account "BLDG"
    And the approved department campaign "Welfare Appeal" with code "WAPPEAL" for "Welfare"

  Scenario: The treasurer moves money to Welfare and the Welfare campaign shows it
    Given I am signed in as the treasurer
    When I open Fund transfers
    And I start a transfer of 2000 from "Building Fund" to "Welfare" because "For the welfare appeal"
    Then the dialog says the transfer counts towards "Welfare Appeal"
    When I send the transfer request
    Then the transfer "For the welfare appeal" is Requested and I cannot approve it
    When the admin approves the transfer "For the welfare appeal"
    Then the transfer "For the welfare appeal" says "Counts towards: Welfare Appeal"
    And the campaign "Welfare Appeal" has raised 2000 with no givers
    When I open the public page of "Welfare Appeal"
    Then it lists "From Building Fund" moved in from other funds with "KES 2,000.00"
