Feature: Link the church WhatsApp number from the app
  S5 (REPORTS_STATEMENT_WHATSAPP, ADR-0022): an admin sees whether the church
  WhatsApp number is linked, logs it out, and links a number again by scanning
  the QR code shown in the app. Groups are picked from the linked number's
  groups instead of pasting an id. The gateway is the backend's e2e fake.

  Background:
    Given the church is set up with its departments and people

  Scenario: An admin logs the number out and links it again by QR
    Given I am signed in as the admin
    When I open Admin → WhatsApp number
    Then the church WhatsApp shows "Connected" with the number "+254 700 000 999"
    When I log out the church WhatsApp
    Then I am told "WhatsApp logged out. Scan the new QR code to link a number."
    And the WhatsApp QR code is shown
    When the church phone scans the QR code and links "254700000123"
    Then the church WhatsApp shows "Connected" with the number "+254 700 000 123"
    And no request left the machine

  Scenario: The gateway is not answering
    Given I am signed in as the admin
    And the WhatsApp gateway is switched off
    When I open Admin → WhatsApp number
    Then the church WhatsApp shows "Gateway not reachable"

  Scenario: A treasurer picks the campaign's WhatsApp group from a list
    Given I am signed in as the treasurer
    When I open the new campaign form
    And I choose the department "Building Fund" and the WhatsApp group "Shamba Givers" in the campaign form
    And I draft the campaign "Church Roof 2026" for "Building Fund" with code "ROOF" and a target of 500000 in the campaign form
    Then the campaign "Church Roof 2026" posts to the WhatsApp group "120363000000000001@g.us"
