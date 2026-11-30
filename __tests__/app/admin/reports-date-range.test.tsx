/**
 * Custom report ranges are sent as calendar days (INVESTIGATIONS/2026-11-29).
 *
 * Regression: the page sent `new Date("2026-10-31").toISOString()`, i.e. UTC
 * midnight = 03:00 on the 31st in Nairobi, and the API cut the range there, so
 * a 25-31 Oct report lost all of 31 Oct and disagreed with the Cash Statement.
 */
import type React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { reportDayArg } from '@/lib/reports/report-date-range'

const { mockGenerateReport, queryCalls } = vi.hoisted(() => ({
  mockGenerateReport: vi.fn(),
  queryCalls: [] as Array<{ variables?: Record<string, unknown> }>,
}))

vi.mock('@apollo/client/react', () => ({
  useQuery: (_query: unknown, options: { variables?: Record<string, unknown> } = {}) => {
    queryCalls.push(options)
    return {
      data: {
        contributionCategories: [{ id: '1', name: 'Tithe', code: 'TITHE' }],
        departmentRoutingReport: {
          summary: {
            totalCompletedAmount: '0', totalCompletedCount: 0,
            guestTopLevelAmount: '0', guestTopLevelCount: 0,
            memberRoutedAmount: '0', memberRoutedCount: 0,
            memberTopLevelAmount: '0', memberTopLevelCount: 0,
          },
          byDepartment: [], byDepartmentPurpose: [], byDepartmentGroup: [],
        },
      },
      loading: false,
      error: null,
      refetch: vi.fn(),
    }
  },
  useMutation: () => [mockGenerateReport, { loading: false }],
  useLazyQuery: () => [vi.fn(), { data: undefined, loading: false, error: null }],
}))

// Native <select> so the report type can be picked in jsdom.
vi.mock('@/components/ui/select', () => ({
  Select: ({ value, onValueChange, children }: { value: string; onValueChange: (v: string) => void; children: React.ReactNode }) => (
    <select value={value} onChange={(e) => onValueChange(e.target.value)}>
      <option value="" />
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  SelectItem: ({ value }: { value: string }) => <option value={value}>{value}</option>,
}))

vi.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ isAuthenticated: true, user: { memberId: 1 }, logout: vi.fn() }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}))
vi.mock('@/lib/hooks/use-user-role', () => ({
  useUserRole: () => ({
    isStaff: true, canAccessAdmin: true, canAccessFeature: () => true, isAuthenticated: true,
    loading: false, adminCategories: [], adminCategoryIds: [], adminGroupNames: [],
  }),
}))
vi.mock('@/components/layouts/admin-layout', () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/auth/admin-protected-route', () => ({
  AdminProtectedRoute: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))

import ReportsPage from '@/app/(dashboard)/admin/reports/page'

function pickCustomRange(from: string, to: string) {
  const reportTypeSelect = screen
    .getAllByRole('combobox')
    .find((el) => el.querySelector('option[value="custom"]')) as HTMLSelectElement
  fireEvent.change(reportTypeSelect, { target: { value: 'custom' } })
  fireEvent.change(screen.getByLabelText('Start Date'), { target: { value: from } })
  fireEvent.change(screen.getByLabelText('End Date'), { target: { value: to } })
}

describe('reportDayArg', () => {
  it('keeps the picked calendar day as is', () => {
    expect(reportDayArg('2026-10-31')).toBe('2026-10-31')
  })

  it('never turns the day into a UTC instant', () => {
    expect(reportDayArg('2026-10-31')).not.toContain('T')
  })

  it('returns null for an empty or malformed value', () => {
    expect(reportDayArg('')).toBeNull()
    expect(reportDayArg(null)).toBeNull()
    expect(reportDayArg('31/10/2026')).toBeNull()
  })
})

describe('ReportsPage custom date range', () => {
  beforeEach(() => {
    mockGenerateReport.mockReset()
    mockGenerateReport.mockResolvedValue({
      data: { generateContributionReport: { success: false, message: 'noop', fileData: null, filename: null, contentType: null } },
    })
    queryCalls.length = 0
  })

  it('exports 25-31 Oct as the calendar days 2026-10-25 and 2026-10-31', async () => {
    render(<ReportsPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Exports' }))
    pickCustomRange('2026-10-25', '2026-10-31')
    fireEvent.click(screen.getByRole('button', { name: /Generate & Download Report/ }))

    await waitFor(() => expect(mockGenerateReport).toHaveBeenCalledTimes(1))
    const { variables } = mockGenerateReport.mock.calls[0][0]
    expect(variables.reportType).toBe('custom')
    expect(variables.dateFrom).toBe('2026-10-25')
    expect(variables.dateTo).toBe('2026-10-31')
  })

  it('asks the on-screen analytics for the same calendar days', () => {
    render(<ReportsPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Exports' }))
    pickCustomRange('2026-10-25', '2026-10-31')

    const routing = queryCalls
      .map((call) => call.variables)
      .filter((v): v is Record<string, unknown> => !!v && 'routingType' in v)
      .at(-1)
    expect(routing).toMatchObject({ dateFrom: '2026-10-25', dateTo: '2026-10-31' })
  })
})
