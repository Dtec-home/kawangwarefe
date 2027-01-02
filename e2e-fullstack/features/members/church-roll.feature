Feature: Tell church members apart from people who only give
  An admin uploads the clerk's list, settles the unclear rows and applies it.
  The auditor's split then shows giving by church members on its own line.

  Background:
    Given the church is set up with its departments and people

  Scenario: The admin applies the clerk's list
    Given I am signed in as the admin
    When I open the church roll
    And I upload the clerk's list:
      """
      Full name,Phone,Roll number,Status
      Mary Wanjiku,<mary>,R-1,Active
      Ann Achieng,<mary>,R-2,Active
      Asha Mohamed,0733000999,R-3,Active
      """
    Then the church roll shows 3 people with 2 ready and 1 to decide
    And the list cannot be applied yet
    When I leave out "Ann Achieng"
    And I apply the church roll
    Then 2 people are church members
    And the giving split has a line for "Church members"
    When I undo the church roll
    Then 0 people are church members

  Scenario: The admin leaves out everyone who was not found
    Given I am signed in as the admin
    When I open the church roll
    And I upload the clerk's list:
      """
      Full name,Phone,Roll number,Status
      Mary Wanjiku,<mary>,R-1,Active
      Asha Mohamed,0733000999,R-3,Active
      """
    And I leave out everyone not found
    Then the church roll shows 2 people with 1 ready and 0 to decide
