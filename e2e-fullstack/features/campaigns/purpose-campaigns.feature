Feature: Campaigns for a whole department or one of its purposes
  Several campaigns can run in one department: one for all its giving and one
  per purpose. A gift to a purpose counts for that purpose's campaign; the
  purpose campaign may also keep the money in the department campaign, and
  then both totals show it (ADR-0021, REPORTS_STATEMENT_WHATSAPP S7).

  Background:
    Given the church is set up with its departments and people
    And the department "Combined" with code "COMB" has the purposes "LCB" and "CKC"
    And the desk has recorded "Combined" gifts of KES 1500 for "LCB", KES 300 for "CKC" and KES 200 with no purpose
    And the department campaign "Combined drive" with code "COMBD" for "Combined" has been approved

  Scenario: One purpose campaign keeps its money in the department campaign, another moves it
    Given I am signed in as the treasurer
    When I draft the purpose campaign "LCB drive" for "Combined" purpose "LCB" with code "LCBD" counting all past giving
    Then the scope preview says "LCB drive" starts with KES 1500 and "Combined drive" goes from KES 2000 to KES 500
    When I choose to also keep the purpose's money in "Combined drive"
    Then the scope preview says "LCB drive" starts with KES 1500 and "Combined drive" goes from KES 2000 to KES 2000
    When I save the campaign as a draft
    And I submit the campaign for approval
    And the pastor signs in and approves the campaign "LCB drive"
    Then the campaign overview shows KES 1500 raised
    And the campaign overview says it shares money with "Combined drive"
    Given the purpose campaign "CKC drive" with code "CKCD" for "Combined" purpose "CKC" that moves its money has been approved
    When I open the campaigns list
    Then the campaigns list shows "Combined drive" with KES 1700 raised, sharing money with "LCB drive"
    And the campaigns list shows "LCB drive" with KES 1500 raised, sharing money with "Combined drive"
    And the campaigns list shows "CKC drive" with KES 300 raised and no shared money
    And no request left the machine
