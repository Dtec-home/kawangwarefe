@web
Feature: WhatsApp posting switches in the app (ADR-0023)
  Plan: WHATSAPP_POSTS_FIX/01_SPRINT_PLAN.md — US-4, US-5, US-7.
  Every group post is switched in the app, for the church and for each
  campaign. Each switch saves when flipped and changes nothing else; the
  campaign screen says what each post will do, or why it will not.

  Scenario: The admin turns on posting after a gift and only that switch changes (US-4)
    Given the admin is on the WhatsApp posts page
    When the admin switches on "Post the totals when a gift arrives"
    Then the church saves only "giftTriggerEnabled" as on
    And "Post the totals when a gift arrives" is on and "Long list" is still off

  Scenario: A refused change puts the switch back and says why (US-4)
    Given the admin is on the WhatsApp posts page and the server refuses changes
    When the admin switches on "Long list"
    Then the admin is told "Admin access required: only admins change the church WhatsApp settings."
    And "Long list" is off

  Scenario: The wait after a gift saves when the box is left (US-4)
    Given the admin is on the WhatsApp posts page
    When the admin sets "Wait after a gift (seconds)" to "120" and leaves the box
    Then the church saves only "giftWaitSeconds" as 120

  Scenario: A campaign shows what each post will do and why (US-7)
    Given the campaign "Church Building" with the church long list off
    Then "Daily totals" says "On — next post"
    And "Long list" says "The long list is off for the whole church"
    And the "Long list" switch cannot be turned on

  Scenario: A campaign switch saves at once and shows the new status (US-5)
    Given the campaign "Church Building" with every church switch on
    When the admin switches off "Daily totals" for the campaign
    Then the campaign saves only the "TOTALS" switch as off
    And "Daily totals" says "Daily totals are off for this campaign"
    And "Long list" says "On — next post"

  Scenario: A paused church shows a banner on the campaign (US-7)
    Given the campaign "Church Building" while posting is paused
    Then the campaign shows "WhatsApp posts are paused for the whole church"
