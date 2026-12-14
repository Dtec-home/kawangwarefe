import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

// `failing` makes every query fail, as when the network is down.
const apollo = vi.hoisted(() => ({ failing: false, refetch: vi.fn() }))

// Mock Apollo
vi.mock('@apollo/client/react', () => ({
  useQuery: vi.fn().mockImplementation(() => apollo.failing ? ({
    data: undefined,
    loading: false,
    error: new Error('Failed to fetch'),
    refetch: apollo.refetch,
  }) : ({
    data: {
      dashboardStats: {
        todayTotal: '25000.00',
        todayCount: 8,
        weekTotal: '150000.00',
        weekCount: 42,
        monthTotal: '500000.00',
        monthCount: 120,
        totalAmount: '2500000.00',
        totalCount: 850,
        totalMembers: 200,
        activeMembers: 175,
      },
      allContributions: {
        items: [
          {
            id: 'r1',
            amount: '5000.00',
            status: 'completed',
            transactionDate: '2025-03-20T10:30:00Z',
            member: { fullName: 'John Kamau', phoneNumber: '254712345678' },
            category: { name: 'Tithe' },
          },
          {
            id: 'r2',
            amount: '2000.00',
            status: 'completed',
            transactionDate: '2025-03-19T14:00:00Z',
            member: { fullName: 'Jane Wanjiku', phoneNumber: '254798765432' },
            category: { name: 'Offering' },
          },
        ],
      },
    },
    loading: false,
    error: null,
    refetch: vi.fn(),
  })),
  useMutation: () => [vi.fn(), { loading: false }],
}))

// Mock auth
vi.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ isAuthenticated: true, user: { memberId: 1 }, logout: vi.fn() }),
  AuthProvider: ({ children }: any) => children,
}))

// Mock user role hook
vi.mock('@/lib/hooks/use-user-role', () => ({
  useUserRole: () => ({
    isStaff: true,
    canAccessAdmin: true,
    canAccessFeature: () => true,
    isAuthenticated: true,
    loading: false,
    adminCategories: [],
    adminCategoryIds: [],
    adminGroupNames: [],
  }),
}))

// Mock admin layout
vi.mock('@/components/layouts/admin-layout', () => ({
  AdminLayout: ({ children }: any) => <div data-testid="admin-layout">{children}</div>,
}))

// Mock admin protected route
vi.mock('@/components/auth/admin-protected-route', () => ({
  AdminProtectedRoute: ({ children }: any) => <div>{children}</div>,
}))

// Mock protected route (overview uses ProtectedRoute, not AdminProtectedRoute)
vi.mock('@/components/auth/protected-route', () => ({
  ProtectedRoute: ({ children }: any) => <div>{children}</div>,
}))

import AdminOverviewPage from '@/app/(dashboard)/admin/page'

describe('AdminOverviewPage', () => {
  beforeEach(() => {
    apollo.failing = false
    apollo.refetch.mockReset()
  })

  it('never shows KES 0 when the totals fail to load (hotfix lane H)', () => {
    apollo.failing = true
    render(<AdminOverviewPage />)
    expect(screen.getByText("We couldn't load the totals")).toBeInTheDocument()
    expect(screen.queryByText(/KES 0\b/)).not.toBeInTheDocument()
    expect(screen.queryByText('Failed to fetch')).not.toBeInTheDocument()
    expect(screen.getByText("We couldn't load recent contributions")).toBeInTheDocument()
    expect(screen.queryByText('No contributions recorded yet')).not.toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: /try again/i })[0])
    expect(apollo.refetch).toHaveBeenCalled()
  })

  it('renders the heading', () => {
    const { container } = render(<AdminOverviewPage />)
    expect(screen.getByText('Dashboard Overview')).toBeInTheDocument()
    expect(container.querySelector('[data-tour="admin-header"]')).toBeInTheDocument()
    expect(container.querySelector('[data-tour="admin-stats"]')).toBeInTheDocument()
    expect(container.querySelector('[data-tour="admin-contributions"]')).toBeInTheDocument()
    expect(container.querySelector('[data-tour="admin-members"]')).toBeInTheDocument()
  })

  it('renders the stats card titles', () => {
    render(<AdminOverviewPage />)
    expect(screen.getByText('Today')).toBeInTheDocument()
    expect(screen.getByText('This Week')).toBeInTheDocument()
    expect(screen.getByText('This Month')).toBeInTheDocument()
    expect(screen.getByText('Total')).toBeInTheDocument()
  })

  it('renders contribution counts in stats', () => {
    render(<AdminOverviewPage />)
    expect(screen.getByText('8 contributions')).toBeInTheDocument()
    expect(screen.getByText('42 contributions')).toBeInTheDocument()
    expect(screen.getByText('120 contributions')).toBeInTheDocument()
    expect(screen.getByText('850 contributions')).toBeInTheDocument()
  })

  it('renders recent contributions section', () => {
    render(<AdminOverviewPage />)
    expect(screen.getByText('Recent Contributions')).toBeInTheDocument()
    expect(screen.getByText('Latest contributions with status')).toBeInTheDocument()
  })

  it('renders member names in recent contributions', () => {
    render(<AdminOverviewPage />)
    expect(screen.getAllByText('John Kamau').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Jane Wanjiku').length).toBeGreaterThan(0)
  })

  it('renders member stats section', () => {
    render(<AdminOverviewPage />)
    expect(screen.getByText('Members')).toBeInTheDocument()
    expect(screen.getByText('200')).toBeInTheDocument()
    expect(screen.getByText('175 active members')).toBeInTheDocument()
  })
})
