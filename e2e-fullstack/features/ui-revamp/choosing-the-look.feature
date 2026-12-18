@look-switching
Feature: Choosing the classic or new look
  UI revamp S3 (ADR-0028), stories US-C1 to US-C6. Each person can use the
  classic or the new look and switch at any time; an admin sets the look for
  people who haven't chosen. These scenarios switch between the looks
  themselves, so they run once, in the "chromium" project.

  Background:
    Given the church is set up with its departments and people

  Scenario: The banner offers the new look, and Not now hides it
    Given I am signed in as the treasurer
    When I open "/admin/expenses"
    Then I see the banner "Try the new look"
    When I choose "Not now" on the banner
    Then the banner is gone, also after a reload

  Scenario: Trying the new look keeps the page, without a reload
    Given I am signed in as the treasurer
    When I open "/admin/expenses"
    And I choose "Try it" on the banner
    Then I am still on "/admin/expenses"
    And I see the new menu without the page having reloaded

  Scenario: Switching back asks why, and the admin sees the count without names
    Given I am signed in as the admin
    And I use the new look
    When I open "/admin/expenses"
    And I choose "Classic" in my account menu
    Then I am asked "Could you tell us why?"
    When I tick "I couldn't find a page" and send
    Then I see the classic look on "/admin/expenses"
    When I open the look for everyone
    Then the reason "I couldn't find a page" is counted 1

  Scenario: An admin makes New the default; a chosen look is kept
    Given the treasurer chose the classic look
    And I am signed in as the admin
    And I open the look for everyone
    When I make "New" the default look
    And the pastor signs in next
    Then the page is drawn in the new look
    When the treasurer signs in next
    Then the page is drawn in the classic look

  Scenario: An admin turns off choosing
    Given the treasurer chose the new look
    And I am signed in as the admin
    And I open the look for everyone
    When I turn off "Let people choose their look"
    And the treasurer signs in next
    Then the page is drawn in the classic look
    And there is no way to switch the look

  Scenario: A member cannot change the church default
    Then the member is refused when changing the look for everyone
