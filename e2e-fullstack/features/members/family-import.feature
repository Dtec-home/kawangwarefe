Feature: Import the parents-and-children list
  ADR-0026 (D-C11, D-C12): the treasurer pastes the list the church shares,
  reviews every match, and applies it; a parent who is not a member yet is
  added with a phone number typed in. Parents then see their children.
  Plan: FAMILY_GIVING/01_SPRINT_PLAN.md (S3).

  Background:
    Given the church is set up with its departments and people

  Scenario: The treasurer imports the list and the parent sees the children
    Given I am signed in as the treasurer
    When I open Families
    And I read the list:
      """
      Parents and their children
      1. Mary Wanjiku
      .Baraka Wanjiku
      .Neema Wanjiku
      2. Daniel Otieno
      .Ian Otieno
      """
    Then the import shows 3 children with 2 ready and 1 waiting
    And the row for "Baraka Wanjiku" says "Exact match: Mary Wanjiku"
    When I apply the ready rows
    Then the import shows 2 applied
    When I add the waiting parent "Daniel Otieno" with the phone number "0712000999"
    Then the import shows 3 applied
    When the member signs in and opens My Family
    Then the family lists "Baraka Wanjiku" and "Neema Wanjiku"
    And "Baraka Wanjiku" has the parents "Mary Wanjiku"
