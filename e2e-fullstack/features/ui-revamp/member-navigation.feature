@new-look
Feature: The member's screens on a phone (new look)
  UI revamp S4 (ADR-0028), stories US-D1 to US-D5. The new look is opt-in:
  these scenarios choose it, so they run only in the "chromium-new" project.

  Background:
    Given the church is set up with its departments and people

  Scenario: The bottom bar puts Give in the middle, and Help is in the header
    Given I am signed in as the member
    And I use the new look as a member on a phone
    When I open "/dashboard" on the phone
    Then the bottom bar shows "Home, History, Give, Pledges, Me"
    And the header has a "Help" button

  Scenario: Me holds the rest
    Given I am signed in as the member
    And I use the new look as a member on a phone
    When I open "/dashboard" on the phone
    And I open "Me" on the bottom bar
    Then Me lists "My profile, Family, Notifications, Phone numbers, Raise funds, Prayer request, Campaigns, Events, Sermons, Help"
    And Me has the look, the theme and "Sign out"

  Scenario: History shows what I gave
    Given the member gives 250 by Pay Bill and keeps the M-Pesa code
    And I am signed in as the member
    And I use the new look as a member on a phone
    When I open "/dashboard" on the phone
    And I tap "History" on the bottom bar
    Then I see my gift of 250 to "Tithe"

  Scenario: Church pages open inside my screens
    Given I am signed in as the member
    And I use the new look as a member on a phone
    When I open "/events" on the phone
    Then the page is drawn in the member frame
    And the bottom bar shows "Home, History, Give, Pledges, Me"
