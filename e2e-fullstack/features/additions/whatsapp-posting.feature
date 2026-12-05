Feature: Switching WhatsApp posts in the app
  ADR-0023 (WHATSAPP_POSTS_FIX US-1, US-2, US-4..US-7): every group post is
  switched in the app, for the church and for each campaign. A gift brings the
  totals post, which names today's givers and tags the new giver once; the long
  list never tags. A switch saves the moment it is flipped and changes nothing else.

  Background:
    Given the church is set up with its departments and people
    And the campaign "Shamba Land" with code "SHAMBA" and WhatsApp group "120363000000000001@g.us" has been approved

  Scenario: A church switch saves the moment it is flipped
    Given I am signed in as the admin
    When I open Admin → WhatsApp posts
    And I switch on "Post the totals when a gift arrives" for the church
    And I reload the page
    Then "Post the totals when a gift arrives" is on for the church
    And "Long list" is off for the church
    And no request left the machine

  Scenario: A gift brings one totals post that names the giver and tags them once
    Given posting after a gift is on for the church
    When the member has given KES 500 to "Shamba Land" by M-Pesa prompt
    Then the group "120363000000000001@g.us" got 1 totals post after a gift
    And that post names the member in the list and tags them once in the shout-out
    And no request left the machine

  Scenario: Turning a campaign's daily totals off in the app stops the gift post
    Given posting after a gift is on for the church
    And I am signed in as the admin
    When I open the "WhatsApp posts" tab of the campaign "Shamba Land"
    And I switch off "Daily totals" for the campaign
    Then the campaign's "Daily totals" status says "Daily totals are off for this campaign"
    When the member has given KES 500 to "Shamba Land" by M-Pesa prompt
    Then nothing was posted to the group "120363000000000001@g.us"
    And no request left the machine

  Scenario: The evening brings the totals, then a long list that tags nobody
    Given the long list is on for the church
    And the member has given KES 500 to "Shamba Land" by M-Pesa prompt
    When the evening posts run at "21:05"
    Then the group "120363000000000001@g.us" got a totals post and then a long list
    And the long list to "120363000000000001@g.us" names the member and tags nobody
    And no request left the machine

  Scenario: Flipping one campaign switch leaves the others alone
    Given I am signed in as the admin
    When I open the "WhatsApp posts" tab of the campaign "Shamba Land"
    And I switch off "Daily totals" for the campaign
    And I switch off "Tag givers in the shout-out" for the campaign
    And I reload the page
    Then "Daily totals" is off for the campaign
    And "Tag givers in the shout-out" is off for the campaign
    And "Long list" is on for the campaign
    And no request left the machine
