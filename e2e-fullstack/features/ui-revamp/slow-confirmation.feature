Feature: A slow M-Pesa confirmation never invites a second payment
  UI_REVAMP hotfix lane H (US-E8). If M-Pesa hasn't confirmed after a minute,
  the giving page says "Still confirming" instead of showing the empty form,
  keeps checking, and moves on by itself when the payment arrives.

  Background:
    Given the church is set up with its departments and people

  Scenario: The giver answers the prompt late and is never asked to pay again
    When a visitor gives KES 900 to "Tithe" from the contribute page with the phone "0733444555"
    Then an M-Pesa prompt went to "254733444555"
    When a minute passes without an answer to the prompt
    Then the giving page says "Still confirming. Please don't pay again." and hides the giving form
    When the visitor finally pays the prompt on "254733444555"
    Then the giving page confirms the payment by itself
    And only one M-Pesa prompt went to "254733444555"
    And no request left the machine
