Feature: Parents give for their children with the children's code
  ADR-0026 and ADR-0027: where the children's code is on (a campaign, a
  department or a purpose), a parent who pays to "<code>-KIDS", or chooses
  "For my children", has the gift recorded as one line per child, paid by the
  parent, on one receipt with one SMS. Without it a gift is the giver's own.
  Campaigns credit the children as "Baraka W.". A treasurer can change a
  split later.
  Plan: FAMILY_GIVING/03_KIDS_CODE_PLAN.md (K1–K3).

  Background:
    Given the church is set up with its departments and people
    And the "Kids" department with code "CHILD" has the purpose "T-shirts" with code "TSHIRT"
    And the member has the children "Baraka" born 2015 and "Neema" born 2017

  Scenario: The treasurer switches the children's code on; a "-KIDS" payment is shared and later re-split
    Given I am signed in as the treasurer
    When I switch on the children's code for "T-shirts" in "Kids"
    Then the purposes page shows the children's code "CHILD-TSHIRT-KIDS"
    When the member pays 300 by Pay Bill to "CHILD-TSHIRT-KIDS"
    Then the member receives an SMS containing "(Baraka, Neema)"
    And the member's children each have 150 paid by the member
    When I open the contributions list
    Then a payment shows "for Baraka, Neema · paid by" the member
    When I re-split that payment back to the giver because "Her own shirt"
    Then the member has their own line of 300 for "T-shirts"

  Scenario: The normal code stays the parent's own gift
    Given the purpose "T-shirts" in "Kids" has the children's code on
    When the member pays 300 by Pay Bill to "CHILD-TSHIRT"
    Then the member has their own line of 300 for "T-shirts"

  Scenario: The desk records the treasurer's split
    Given the purpose "T-shirts" in "Kids" has the children's code on
    And I am signed in as the treasurer
    When the treasurer records 500 cash from the member for "T-shirts" in "Kids" with Baraka 400 and Neema 100
    Then Baraka has 400 and Neema has 100 paid by the member

  Scenario: A parent gives on USSD for one child
    Given the purpose "T-shirts" in "Kids" has the children's code on
    When the member dials USSD and gives 200 to "T-shirts" in "Kids" for one child, "Neema"
    And the member approves the M-Pesa prompt
    Then Neema has 200 and Baraka has nothing paid by the member

  Scenario: A children's day on the Land Purchase campaign credits the children
    Given an approved campaign "Kids Land Day" in the "Building Fund" department with Pay Bill code "LANDDAY"
    And I am signed in as the treasurer
    When I switch on the campaign's children's code
    Then the campaign shows the children's code "LANDDAY-KIDS"
    When the member pays 1000 by Pay Bill to "LANDDAY-KIDS"
    Then the campaign's WhatsApp list names the children with 500 each and not the member
