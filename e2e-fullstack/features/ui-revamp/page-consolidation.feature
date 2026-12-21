@new-look
Feature: Long pages become one page with tabs (UI revamp S6, new look)
  Every URL still works; the tabs keep their place in the URL.

  Background:
    Given the church is set up with its departments and people

  Scenario: Church content is one page with tabs
    Given I am signed in as the admin
    When I open "content" from the menu
    Then the "Church content" tabs are "Announcements, Devotionals, Events, Videos"
    When I choose the "Events" tab
    Then I am on "/admin/events" with the "Events" tab current

  Scenario: WhatsApp settings are one page with three tabs
    Given I am signed in as the admin
    When I open "settings.whatsapp-posts" from the menu
    Then the "WhatsApp" tabs are "Number, Default posts, Post profiles"
    And I am on "/admin/whatsapp-posts" with the "Default posts" tab current

  Scenario: Department admins and leaders are one page
    Given I am signed in as the admin
    When I open "settings.leaders" from the menu
    Then the "Admins and leaders" tabs are "Department admins, Leaders"

  Scenario: Messages keep their tab in the URL
    Given I am signed in as the admin
    When I open "messaging" from the menu
    And I choose the "Sent messages" page tab
    Then the address ends with "?tab=history"
    When I reload the page
    Then the "Sent messages" page tab is selected

  Scenario: Finance reports keep their tab in the URL
    Given I am signed in as the treasurer
    When I open "reports" from the menu
    And I choose the "Member progress" page tab
    Then the address ends with "?tab=progress"
    When I reload the page
    Then the "Member progress" page tab is selected

  Scenario: A new department opens in a side panel with the rare choices folded away
    Given I am signed in as the admin
    When I open "settings.departments" from the menu
    And I press the "Add Department" button
    Then a "New department" panel opens
    And "Department Type" shows only after I open "Advanced"

  Scenario: A campaign shows its name above grouped tabs
    Given an approved campaign "Roof Appeal" with the code "ROOF6"
    And I am signed in as the treasurer
    When I open the campaign "Roof Appeal"
    Then the page heading is "Roof Appeal" with a way back to all campaigns
    And the campaign tabs are grouped as "Run, Money, Settings"
