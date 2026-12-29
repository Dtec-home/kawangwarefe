Feature: A leader names a report writer who writes on the leader's behalf
  The Building Fund leader names a member to write the yearly report. The writer
  writes and submits it; the pastor sees who prepared it and for whom, and
  approves it. Plan: FAMILY_GIVING/01_SPRINT_PLAN.md (S1, ADR-0024).

  Background:
    Given the church is set up with its departments and people
    And the admin has opened the reporting period "2026-2027" from "2026-07-01" to "2027-06-30" due "2027-07-31"

  Scenario: A named writer submits the report and the pastor sees who prepared it
    Given I am signed in as the dept_admin
    When I open Department Reports
    And I name "Mary Wanjiku" as a report writer for "Building Fund"
    Then the "Building Fund" card lists the writer "Mary Wanjiku"
    When the member signs in and opens Department Reports from the menu
    Then the "Building Fund" card says "You're writing this report on behalf of Dan Builder (Building Fund leader)."
    When I start the "Building Fund" report
    And I write the introduction "We look after the church buildings."
    And I add the objectives "Repair the roof"
    And I add the achievement "Roof repaired in March" for the objective "Repair the roof"
    And I write the conclusion "Thank you to every giver."
    And I add other money "in" of "5000" for "Camp fees"
    And I add other money "out" of "1,500.50" for "Camp food"
    Then the report says it is saved
    And the other money total says "3,499.50" is left
    And the financial statement shows money in of "0"
    When I preview and submit the report
    Then the report shows the status "Submitted"
    When the pastor opens the "Building Fund" report from the tracker for "2026-2027"
    Then the report says "Prepared by Mary Wanjiku on behalf of Dan Builder (Building Fund leader)"
    And the downloaded Word report says "Prepared by Mary Wanjiku on behalf of Dan Builder (Building Fund leader)"
    And the downloaded Word report lists the other money "Camp fees" and "Camp food"
    When I open the "Building Fund" report and approve it
    Then the tracker shows "Building Fund" as "Approved"

  Scenario: A writer the leader removes no longer sees the report
    Given I am signed in as the dept_admin
    When I open Department Reports
    And I name "Mary Wanjiku" as a report writer for "Building Fund"
    And I remove "Mary Wanjiku" as a report writer for "Building Fund"
    Then the "Building Fund" card lists no writers
    When the member signs in
    Then Department Reports is closed to the member
