Feature: WhatsApp post profiles for the daily totals and the long list
  US-6.1..US-6.4 (REPORTS_STATEMENT_WHATSAPP S6, ADR-0020): staff set up a reusable
  long-list profile, a campaign follows it, they preview and send it now, the
  schedule sends it in numbered parts when it is long, and the history shows it.

  Background:
    Given the church is set up with its departments and people
    And the campaign "Shamba Land" with code "SHAMBA" and WhatsApp group "120363000000000001@g.us" has been approved
    And the member has given KES 500 to "Shamba Land" by M-Pesa prompt

  Scenario: An admin creates a long-list profile, a campaign follows it, preview and send now
    Given I am signed in as the admin
    When I open Admin → Post profiles
    And I create a long-list profile "Nightly list" posting once a day at "21:00" sorted by name
    Then I am told "Post profile saved."
    And the long-list profiles include "Nightly list" used by 0 campaigns
    When I open Admin → WhatsApp posts
    And I switch on "Long list" for the church
    And I open the "WhatsApp posts" tab of the campaign "Shamba Land"
    And I choose the long-list profile "Nightly list" and save
    Then I am told "WhatsApp posts for this campaign saved."
    When I preview the long list
    Then the long-list preview names the member with "500"
    When I send the long list now
    Then I am told "Posted to the WhatsApp group."
    And the long-list post sent now to "120363000000000001@g.us" names the member
    And the post history shows a sent long list by "Nightly list"
    And no request left the machine

  Scenario: The schedule sends a long list in numbered parts, once
    Given I am signed in as the admin
    And "Shamba Land" follows the long-list profile "Nightly list" at "21:00" with the long list on
    When the post profiles run at "21:00" with messages of at most 200 characters
    And the post profiles run at "21:00" with messages of at most 200 characters
    Then the group "120363000000000001@g.us" got the long list once, in numbered parts
    When I open the "WhatsApp posts" tab of the campaign "Shamba Land"
    Then the post history shows a sent long list by "Nightly list" in more than 1 part
    And no request left the machine
