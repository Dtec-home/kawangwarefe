Feature: A member gives, finds the receipt and gives again on a phone (UI revamp S7, both looks)

  Background:
    Given the church is set up with its departments and people

  Scenario: The whole giving journey on a 360 px phone
    Given my screen is 360 px wide
    And I am signed in as the member
    When I open the giving page
    And I choose "Tithe" and the quick amount "500"
    And I confirm and pay the M-Pesa prompt
    Then the payment is confirmed and "View receipt" is the main action
    And no internal reference is shown
    When I press the "View receipt" button
    Then I see the church receipt with Share and Download
    When I open the giving page
    Then my last gift "Tithe KES 500" is offered
    When I press the "Give again" button
    Then the form holds "Tithe" with 500
    And the page does not scroll sideways

  Scenario: Notification choices are saved with the account
    Given I am signed in as the member
    When I turn off "Events" in my notification choices and save
    Then I am told "Saved to your account"
    When I sign in again on another phone
    Then "Events" is still off in my notification choices

  Scenario: A new sign-in code is sent without retyping the number
    When the member asks for a sign-in code
    Then the code page shows the number as "+254 7" and offers a new code after a short wait
