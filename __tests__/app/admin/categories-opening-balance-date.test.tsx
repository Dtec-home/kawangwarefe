/**
 * Categories page — Fund Settings opening-balance date (MP-11 F.11).
 *
 * The backend returns the stored date as a UTC datetime: Nairobi midnight of
 * 15 Jan is "2026-01-14T21:00:00+00:00". The dialog must show 15 Jan and save
 * 15 Jan, not move the date back one day on every save. Run with
 * TZ=Africa/Nairobi (UTC+3) as well as UTC.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

const { mockUpdateSettings } = vi.hoisted(() => ({ mockUpdateSettings: vi.fn() }))

vi.mock('@apollo/client/react', () => ({
  useQuery: (query: { loc?: { source?: { body?: string } } }) => {
    const body = query?.loc?.source?.body || ''
    if (body.includes('groupsList')) return { data: { groupsList: [] }, loading: false, refetch: vi.fn() }
    if (body.includes('statementColumns')) return { data: undefined, loading: false, refetch: vi.fn() }
    return {
      data: {
        contributionCategories: [
          {
            id: '1', name: 'Building Fund', code: 'BLDG', description: '', isActive: true, routingMode: 'TOP_LEVEL',
            isTrustFund: false, statementOrder: 10,
            expenseTrackingEnabled: true, openingBalance: '5000.00',
            openingBalanceDate: '2026-01-14T21:00:00+00:00', netBalance: '5000.00', totalExpenses: '0',
          },
        ],
      },
      loading: false,
      refetch: vi.fn(),
    }
  },
  useMutation: (doc: { loc?: { source?: { body?: string } } }) => {
    const body = doc?.loc?.source?.body || ''
    if (body.includes('updateFundExpenseSettings')) return [mockUpdateSettings, { loading: false }]
    return [vi.fn(), { loading: false }]
  },
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/lib/hooks/use-user-role', () => ({ useUserRole: () => ({ isAdmin: true, isTreasurer: false }) }))
vi.mock('@/components/layouts/admin-layout', () => ({
  AdminLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/auth/admin-protected-route', () => ({
  AdminProtectedRoute: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/hooks/use-confirm-dialog', () => ({
  useConfirmDialog: () => ({ confirm: vi.fn(), ConfirmDialog: () => null }),
}))

import CategoryManagementPage from '@/app/(dashboard)/admin/categories/page'

describe('Categories page — opening-balance date (F.11)', () => {
  it('shows and saves the same calendar date the treasurer chose', async () => {
    mockUpdateSettings.mockResolvedValue({ data: { updateFundExpenseSettings: { success: true, message: 'Saved' } } })
    render(<CategoryManagementPage />)

    fireEvent.click(screen.getByRole('button', { name: /Fund Settings/i }))
    const dateInput = screen.getByLabelText('Opening Balance Date') as HTMLInputElement
    expect(dateInput.value).toBe('2026-01-15')

    fireEvent.click(screen.getByRole('button', { name: 'Save Settings' }))
    await waitFor(() => expect(mockUpdateSettings).toHaveBeenCalledTimes(1))
    expect(mockUpdateSettings.mock.calls[0][0].variables.openingBalanceDate).toBe('2026-01-15')
  })
})
