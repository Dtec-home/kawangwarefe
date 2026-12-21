Feature: Pages behave the same way everywhere (UI revamp S5, both looks)

  Background:
    Given the church is set up with its departments and people

  Scenario: A failed page offers Try again, never a technical error
    Given I am signed in as the treasurer
    And the contributions list fails to load
    When I open "contributions" from the menu
    Then I see "We couldn't load this page" and a "Try again" button
    And no technical error is shown
    When the contributions list loads again and I press "Try again"
    Then the contributions list is shown

  Scenario: Deactivating a department asks first and changes nothing on Cancel
    Given I am signed in as the admin
    When I open "settings.departments" from the menu
    And I choose "Deactivate" for the department "Welfare"
    Then I am asked "Deactivate Welfare?" with what will happen
    When I press "Cancel" in the question
    Then the department "Welfare" is still active

  Scenario: Wrong input is shown next to the field
    Given I am signed in as the treasurer
    When I open "expenses" from the menu
    And I request an expense without an amount
    Then "Enter an amount" is shown under the Amount field

  Scenario: Cash handover fits a phone
    Given I am signed in as the treasurer
    And I use a phone
    When I open the Cash handover page
    Then the page does not scroll sideways

  Scenario: The most used pages have no serious accessibility problems
    Given I am signed in as the admin
    Then an accessibility scan finds nothing serious on the most used pages

  Scenario: What members open on a phone has no serious accessibility problems
    Given I am signed in as the member
    And I use a phone
    Then an accessibility scan finds nothing serious on the member pages

  Scenario: What admins open on a phone has no serious accessibility problems
    Given I am signed in as the admin
    And I use a phone
    Then an accessibility scan finds nothing serious on the admin pages
