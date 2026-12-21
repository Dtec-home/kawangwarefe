/**
 * The welcome tour starts once for a member with no gifts, never again after
 * they finished or closed it (S5: it used to come back on every visit).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, act } from '@testing-library/react'
import React from 'react'

const start = vi.fn()
let completed = false

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/dashboard' }))
vi.mock('next/image', () => ({ default: ({ src, alt }: any) => React.createElement('img', { src, alt }) }))
vi.mock('@apollo/client/react', () => ({
  useQuery: () => ({ data: null, loading: false, error: null, refetch: vi.fn() }),
  useMutation: () => [vi.fn(), { loading: false }],
}))
vi.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ isAuthenticated: true, user: { fullName: 'Test', memberId: 1, phoneNumber: '254712345678' }, logout: vi.fn(), isLoading: false }),
}))
vi.mock('@/components/auth/protected-route', () => ({ ProtectedRoute: ({ children }: any) => React.createElement('div', null, children) }))
vi.mock('@/lib/hooks/use-user-role', () => ({
  useUserRole: () => ({ isStaff: false, canAccessAdmin: false, isContentAdmin: false, isCategoryAdmin: false, isGroupAdmin: false, loading: false, adminCategories: [] }),
}))
vi.mock('@/lib/hooks/use-category-admin', () => ({ useMyCategoryAdminRoles: () => ({ roles: [], loading: false }) }))
vi.mock('@/lib/hooks/use-onboarding', () => ({ useOnboarding: () => ({ isComplete: true, complete: vi.fn() }) }))
vi.mock('@/hooks/use-tour', () => ({ useTour: () => ({ start, isReady: true, isCompleted: completed }) }))
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn() } }))

import DashboardPage from '@/app/(dashboard)/dashboard/page'

describe('Dashboard welcome tour', () => {
  beforeEach(() => { vi.useFakeTimers(); start.mockClear() })
  afterEach(() => vi.useRealTimers())

  it('starts for a new member with no gifts', () => {
    completed = false
    render(<DashboardPage />)
    act(() => { vi.advanceTimersByTime(600) })
    expect(start).toHaveBeenCalled()
  })

  it('does not come back once the member finished or closed it', () => {
    completed = true
    render(<DashboardPage />)
    act(() => { vi.advanceTimersByTime(600) })
    expect(start).not.toHaveBeenCalled()
  })
})
