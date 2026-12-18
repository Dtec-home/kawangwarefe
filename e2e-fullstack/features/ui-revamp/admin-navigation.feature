@new-look
Feature: Short admin menu and a separate Settings page (new look)
  UI revamp S2 (ADR-0028), stories US-A1 to US-A7 and US-B1 to US-B4.
  The new look is opt-in: these scenarios choose it, so they run only in the
  "chromium-new" project. The same pages stay reachable in both looks
  (checked for every role in __tests__/navigation/parity.test.ts).

  Background:
    Given the church is set up with its departments and people

  Scenario: The treasurer's menu holds daily work only
    Given I am signed in as the treasurer
    And I use the new look
    When I open the admin area
    Then the sidebar groups are "Giving, Money, Fundraising, Communicate"
    And the sidebar has no link to "Statement settings, Cash statement layout, Catch-up windows, Groups, WhatsApp number"
    And "Record giving" is the first action in the sidebar

  Scenario: Settings holds the set-once pages, found by word
    Given I am signed in as the admin
    And I use the new look
    When I open the admin area
    And I open "Settings" from the sidebar
    Then I see the settings sections "Church structure, People and roles, Money, WhatsApp and SMS, Data tools, My preferences"
    When I search settings for "statement"
    And I open the setting "Cash statement layout"
    Then I see the cash statement layout inside the Settings frame

  Scenario: Someone with no setting has no Settings link
    Given I am signed in as the clerk
    And I use the new look
    When I open the department reports
    Then the sidebar has no link to "Settings"
    And the sidebar has a link to "Department reports"

  Scenario: Go to a page with the keyboard
    Given I am signed in as the treasurer
    And I use the new look
    When I open the admin area
    And I press "Control+K" and type "mpesa"
    Then the first result is "M-Pesa inbox"
    When I press "Enter"
    Then I am on "/admin/c2b-transactions"

  Scenario: Badges and Home cards show work waiting
    Given 3 Pay Bill payments arrive that match no member account
    And I am signed in as the treasurer
    And I use the new look
    When I open the admin area
    Then "M-Pesa inbox" shows the badge "3"
    And Home shows the card "3 payments to match"

  Scenario: An old saved link opens inside the Settings frame
    Given I am signed in as the treasurer
    And I use the new look
    When I open "/admin/statement-settings" from a saved link
    Then I see the cash statement layout inside the Settings frame

  Scenario: On a phone the bottom bar holds the daily places and More
    Given I use a phone
    And I am signed in as the treasurer
    And I use the new look
    When I open the admin area
    Then the phone bar shows "Home, Record, M-Pesa, Members, More"
    When I open "More" on the phone bar
    Then the sheet lists the groups "Giving, Money, Fundraising, Communicate"
