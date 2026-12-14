Feature: Each person's look is saved and read back
  UI revamp S1 (ADR-0028). Nothing changes on screen yet: this checks the
  groundwork. Classic is everyone's look until they choose otherwise; a choice
  is saved on the server and follows the person to the next sign-in.
  Runs in both Playwright projects: "chromium" (classic) and "chromium-new".

  Background:
    Given the church is set up with its departments and people

  Scenario: The look of this run is the one saved and drawn
    Given I am signed in as the treasurer
    Then the page is drawn in this run's look
    And the server has this run's look saved for me

  Scenario: A choice survives signing out and in again
    Given I am signed in as the treasurer
    When I choose the new look
    Then the page is drawn in the new look
    When I sign out and sign in again as the treasurer
    Then the page is drawn in the new look
    When I choose the classic look
    Then the page is drawn in the classic look
