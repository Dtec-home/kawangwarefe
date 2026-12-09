/**
 * Report writers (ADR-0024, FAMILY_GIVING §A): the "Report writers" dialog,
 * the "on behalf of" line on My reports, the prepared line in the preview,
 * and a leaderless department with a writer counted as reporting.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MockedProvider, type MockedResponse } from "@apollo/client/testing/react";

import { ManageWritersDialog } from "@/components/department-reports/manage-writers-dialog";
import { MyReports } from "@/components/department-reports/editor/my-reports";
import { ReportPreview } from "@/components/department-reports/report-preview";
import { splitByLeader } from "@/components/department-reports/staff/tracker-filters";
import {
  ASSIGN_REPORT_WRITER,
  GET_MY_DEPARTMENT_REPORTS,
  GET_MY_WRITING_ASSIGNMENTS,
  GET_REPORTING_PERIODS,
  GET_REPORT_WRITERS,
  GET_REPORT_WRITER_CANDIDATES,
  REVOKE_REPORT_WRITER,
} from "@/lib/graphql/department-reports";

import { OPEN_PERIOD, report, trackerRow } from "./editor/fixtures";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn(), back: vi.fn() }),
  usePathname: () => "/admin/department-reports",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/lib/hooks/use-user-role", () => ({ useUserRole: () => ({ isStaff: false, isAdmin: false, isClerk: false }) }));
const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("sonner", () => ({ toast }));

afterEach(() => {
  toast.success.mockReset();
  toast.error.mockReset();
});

const YOUTH = { id: "7", name: "Youth" };

const person = (id: string, fullName: string, memberNumber = `00${id}`) => ({
  __typename: "WriterCandidate",
  id,
  fullName,
  memberNumber,
});

const writer = (overrides: Record<string, unknown> = {}) => ({
  __typename: "ReportWriter",
  id: "31",
  periodId: OPEN_PERIOD.id,
  departmentId: YOUTH.id,
  departmentName: "Youth",
  member: person("40", "Wanjiru Test"),
  onBehalfOf: person("41", "Leah Test"),
  forDepartment: false,
  onBehalfOfLabel: "Leah Test (Youth leader)",
  assignedBy: "Leah Test",
  assignedAt: "2026-12-06T08:00:00Z",
  active: true,
  ...overrides,
});

const writersMock = (writers: unknown[]): MockedResponse => ({
  request: { query: GET_REPORT_WRITERS, variables: { periodId: OPEN_PERIOD.id, departmentId: YOUTH.id } },
  result: { data: { reportWriters: writers } },
});

function openDialog(mocks: MockedResponse[], onChanged = vi.fn()) {
  render(
    <MockedProvider mocks={mocks}>
      <ManageWritersDialog open onOpenChange={vi.fn()} periodId={OPEN_PERIOD.id} department={YOUTH} onChanged={onChanged} />
    </MockedProvider>,
  );
  return onChanged;
}

describe("ManageWritersDialog", () => {
  it("lists the writers and on whose behalf they write", async () => {
    openDialog([writersMock([writer()])]);
    const list = await screen.findByTestId("writers-list");
    expect(list).toHaveTextContent("Wanjiru Test");
    expect(list).toHaveTextContent("On behalf of Leah Test (Youth leader)");
  });

  it("searches by name, adds a writer and refreshes", async () => {
    const user = userEvent.setup();
    const onChanged = openDialog([
      writersMock([]),
      {
        request: { query: GET_REPORT_WRITER_CANDIDATES, variables: { departmentId: YOUTH.id, search: "wanj" } },
        result: { data: { reportWriterCandidates: [person("40", "Wanjiru Test")] } },
      },
      {
        request: {
          query: ASSIGN_REPORT_WRITER,
          variables: { periodId: OPEN_PERIOD.id, departmentId: YOUTH.id, memberId: "40", forDepartment: true },
        },
        result: { data: { assignReportWriter: writer({ forDepartment: true, onBehalfOf: null, onBehalfOfLabel: "the Youth department" }) } },
      },
      writersMock([writer({ onBehalfOfLabel: "the Youth department" })]),
    ]);
    expect(await screen.findByText(/Nobody yet/)).toBeInTheDocument();
    await user.click(screen.getByLabelText(/department as a whole/));
    await user.type(screen.getByLabelText(/Search members/), "wanj");
    const candidates = await screen.findByTestId("writer-candidates");
    expect(candidates).toHaveTextContent("Member 0040");
    await user.click(within(candidates).getByRole("button", { name: /Add/ }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Wanjiru Test can now write the Youth report."));
    expect(onChanged).toHaveBeenCalled();
    expect(await screen.findByText("On behalf of the Youth department")).toBeInTheDocument();
  });

  it("explains a refusal in plain words", async () => {
    const user = userEvent.setup();
    openDialog([
      writersMock([]),
      {
        request: { query: GET_REPORT_WRITER_CANDIDATES, variables: { departmentId: YOUTH.id, search: "wanj" } },
        result: { data: { reportWriterCandidates: [person("40", "Wanjiru Test")] } },
      },
      {
        request: {
          query: ASSIGN_REPORT_WRITER,
          variables: { periodId: OPEN_PERIOD.id, departmentId: YOUTH.id, memberId: "40", forDepartment: false },
        },
        result: {
          data: {
            assignReportWriter: { __typename: "ReportError", code: "leaderless_admin_only", message: "x", missing: [] },
          },
        },
      },
    ]);
    await user.type(await screen.findByLabelText(/Search members/), "wanj");
    await user.click(within(await screen.findByTestId("writer-candidates")).getByRole("button", { name: /Add/ }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "This department has no leader, so only an admin can name its report writers.",
      ),
    );
  });

  it("does not search until two letters are typed", async () => {
    const user = userEvent.setup();
    openDialog([writersMock([])]);
    await user.type(await screen.findByLabelText(/Search members/), "w");
    expect(screen.getByText("Type at least 2 letters to search.")).toBeInTheDocument();
  });

  it("removes a writer", async () => {
    const user = userEvent.setup();
    openDialog([
      writersMock([writer()]),
      {
        request: { query: REVOKE_REPORT_WRITER, variables: { id: "31" } },
        result: { data: { revokeReportWriter: writer({ active: false }) } },
      },
      writersMock([]),
    ]);
    await user.click(await screen.findByRole("button", { name: "Remove Wanjiru Test" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Wanjiru Test no longer writes the Youth report."));
    expect(await screen.findByText(/Nobody yet/)).toBeInTheDocument();
  });
});

describe("My reports for a writer", () => {
  it("says on whose behalf the report is written and names the writers", async () => {
    const row = trackerRow({
      department: { __typename: "ContributionCategoryType", id: "7", name: "Youth", code: "YOUTH" } as never,
      writerNames: ["Wanjiru Test"],
    });
    render(
      <MockedProvider
        mocks={[
          { request: { query: GET_REPORTING_PERIODS }, result: { data: { reportingPeriods: [OPEN_PERIOD] } } },
          {
            request: { query: GET_MY_DEPARTMENT_REPORTS, variables: { periodId: null } },
            result: { data: { myDepartmentReports: [row] } },
          },
          {
            request: { query: GET_MY_WRITING_ASSIGNMENTS },
            result: { data: { myWritingAssignments: [writer()] } },
          },
        ]}
      >
        <MyReports />
      </MockedProvider>,
    );
    expect(await screen.findByTestId("writing-on-behalf")).toHaveTextContent(
      "You're writing this report on behalf of Leah Test (Youth leader).",
    );
    expect(screen.getByTestId("dept-report-card")).toHaveTextContent("Writers: Wanjiru Test");
    expect(screen.queryByRole("button", { name: /Report writers/ })).not.toBeInTheDocument();
  });

  it("offers Report writers to a leader who may manage them", async () => {
    render(
      <MockedProvider
        mocks={[
          { request: { query: GET_REPORTING_PERIODS }, result: { data: { reportingPeriods: [OPEN_PERIOD] } } },
          {
            request: { query: GET_MY_DEPARTMENT_REPORTS, variables: { periodId: null } },
            result: { data: { myDepartmentReports: [trackerRow({ canManageWriters: true })] } },
          },
          { request: { query: GET_MY_WRITING_ASSIGNMENTS }, result: { data: { myWritingAssignments: [] } } },
        ]}
      >
        <MyReports />
      </MockedProvider>,
    );
    expect(await screen.findByRole("button", { name: /Report writers/ })).toBeInTheDocument();
  });
});

describe("Report preview", () => {
  it("prints who prepared the report and for whom", () => {
    render(<ReportPreview report={report({ preparedLine: "Prepared by Wanjiru Test on behalf of the Youth department" })} />);
    expect(screen.getByTestId("prepared-line")).toHaveTextContent(
      "Prepared by Wanjiru Test on behalf of the Youth department",
    );
  });

  it("prints nothing extra for a leader's own report", () => {
    render(<ReportPreview report={report()} />);
    expect(screen.queryByTestId("prepared-line")).not.toBeInTheDocument();
  });
});

describe("Tracker grouping", () => {
  it("keeps a department with no leader but a writer with the reporting departments", () => {
    const staffed = trackerRow({ leaderNames: [], writerNames: ["Wanjiru Test"] });
    const empty = trackerRow({ leaderNames: [], writerNames: [] });
    const { reporting, unassigned } = splitByLeader([staffed, empty]);
    expect(reporting).toEqual([staffed]);
    expect(unassigned).toEqual([empty]);
  });
});
