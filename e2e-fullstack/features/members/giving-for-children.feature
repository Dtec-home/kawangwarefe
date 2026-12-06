Feature: Parents give for their children
  ADR-0026 (D-C3…D-C10): a purpose switched to "parents give for their
  children" records a parent's gift as one line per child, paid by the parent,
  on one receipt with one SMS. Pay Bill shares equally; the desk and USSD can
  choose; a treasurer can change the split later.
  Plan: FAMILY_GIVING/01_SPRINT_PLAN.md (S4, S5).

  Background:
    Given the church is set up with its departments and people
    And the "Kids" department with code "KIDS" has the purpose "T-shirts" with code "TSHIRT"
    And the member has the children "Baraka" born 2015 and "Neema" born 2017

  Scenario: The treasurer switches the purpose on; a Pay Bill payment is shared and later re-split
    Given I am signed in as the treasurer
    When I switch on parents giving for their children for "T-shirts" in "Kids"
    And the member pays 300 by Pay Bill to "KIDS-TSHIRT"
    Then the member receives an SMS containing "(Baraka, Neema)"
    And the member's children each have 150 paid by the member
    When I open the contributions list
    Then a payment shows "for Baraka, Neema · paid by" the member
    When I re-split that payment back to the giver because "Her own shirt"
    Then the member has their own line of 300 for "T-shirts"

  Scenario: The desk records the treasurer's split
    Given the purpose "T-shirts" in "Kids" is for children
    And I am signed in as the treasurer
    When the treasurer records 500 cash from the member for "T-shirts" in "Kids" with Baraka 400 and Neema 100
    Then Baraka has 400 and Neema has 100 paid by the member

  Scenario: A parent gives on USSD for one child
    Given the purpose "T-shirts" in "Kids" is for children
    When the member dials USSD and gives 200 to "T-shirts" in "Kids" for one child, "Neema"
    And the member approves the M-Pesa prompt
    Then Neema has 200 and Baraka has nothing paid by the member
