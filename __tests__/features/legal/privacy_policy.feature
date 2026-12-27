Feature: Privacy Policy page
  Google Play needs a public privacy policy that is clearly labelled
  "Privacy Policy". The mobile app's Privacy Policy button and the Play
  listing both open www.sdakawangware.org/privacy.

  Scenario: The page is clearly labelled
    When a visitor opens the privacy policy page
    Then the first heading reads "Privacy Policy"

  Scenario: A member can find how to delete their account
    When a visitor opens the privacy policy page
    Then there is a section "Delete your account and data"
    And it gives the email "admin@sdakawangware.org"

  Scenario: The site footer links to the policy
    When a visitor opens any page
    Then the footer has a "Privacy Policy" link to "/privacy"
