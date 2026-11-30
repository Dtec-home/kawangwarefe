Feature: Cash statement settings, LCB summary and weekly totals
  REPORTS_STATEMENT_WHATSAPP S2–S4 (US-2.1–US-4.2): the treasurer picks the LCB
  purpose and drags the columns into order; the downloaded statement shows the
  LCB block, every local department, the columns in that order, and the
  weekly and daily totals.

  Background:
    Given the church is set up with its departments and people
    And "Tithe" is a trust fund and "Offering" has the purpose "LCB"
    And the member gives by Pay Bill:
      | account   | amount |
      | TITHE     | 1000   |
      | OFFER-LCB | 600    |
      | OFFER     | 400    |
      | BLDG      | 300    |

  Scenario: The treasurer sets the LCB purpose and column order, and the export follows them
    Given I am signed in as the treasurer
    When I open the cash statement settings from Reports → Exports
    And I choose "Offering – LCB" as the LCB purpose and save it
    And I drag "WELFARE" to the top of the local funds and save the column order
    Then the header preview lists "TITHE" first and "WELFARE" first among the local funds
    When I download the cash statement for the last 9 days as Excel
    Then today's sheet has the column headers "TITHE", then the local funds in my order
    And the Summary sheet shows "LCB — included in OFFERING" with 600
    And the Summary sheet lists every local department and a local total of 1300
    And the "Weekly summary" sheet has Sunday–Saturday weeks adding up to 2300
    And the "Daily totals" sheet lists today with 2300 and a range total of 2300
    And no request left the machine

  Scenario: The pastor can see the settings but not change them
    Given I am signed in as the pastor
    When I open the cash statement settings page
    Then the LCB purpose picker and the column order are read-only
