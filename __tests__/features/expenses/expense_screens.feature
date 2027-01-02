Feature: Filling in an expense one short screen at a time
  As a treasurer on a phone
  I want the expense form split into short screens
  So that I can fill it in without losing my place

  Scenario: A step is not passed until it is complete
    Given I am on the "Who and how much" screen
    When I press Next without an amount
    Then I see "Enter an amount"
    And I am still on step 2

  Scenario: Everything is shown once more before it is sent
    Given I am on the "Check" screen for KES 2500 to "Jane Plumber"
    Then nothing has been sent
    When I press "Save Changes"
    Then the request for "2500.00" to "Jane Plumber" is sent
    And I am taken to the expense's own screen
