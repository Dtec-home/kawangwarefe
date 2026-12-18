/**
 * Members page — phone numbers by role (MP-11 F.12).
 *
 * The backend lets only an admin or a pastor change another member's numbers
 * (adminAddMemberPhone, removeMemberPhone, setPrimaryPhone, updateMember's
 * phoneNumber: MemberPermissions.can_manage). A treasurer sees the numbers
 * read-only, as on mobile, instead of controls that then fail.
 */
import type { ReactNode } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'

const { roleMock, mockMutate } = vi.hoisted(() => ({
  roleMock: { isStaff: true, isAdmin: false, isTreasurer: true },
  mockMutate: vi.fn(),
}))

vi.mock('@apollo/client/react', () => ({
  useQuery: (query: { definitions?: { kind: string; name?: { value: string } }[] }) => {
    const op = query?.definitions?.find((d) => d.kind === 'OperationDefinition')?.name?.value ?? ''
    if (op === 'MemberPhones') {
      return { data: { memberPhones: [
        { id: '1', phoneNumber: '254712345678', label: '', isPrimary: true, verified: true, source: 'registration', createdAt: '2026-01-01' },
        { id: '2', phoneNumber: '254733000002', label: 'Airtel', isPrimary: false, verified: true, source: 'admin', createdAt: '2026-01-02' },
      ] }, loading: false, refetch: vi.fn() }
    }
    return {
      data: {
        membersList: {
          items: [
            { id: '1', fullName: 'John Doe', firstName: 'John', lastName: 'Doe', phoneNumber: '254712345678', email: 'john@test.com', isActive: true, roles: [], groups: [], createdAt: '2024-01-01', memberNumber: 'M001', departmentIdentifiers: [] },
          ],
          total: 1,
          hasMore: false,
        },
        groupsList: [],
        contributionCategories: [],
        possibleDuplicateMembers: { total: 0, hasMore: false, items: [] },
        memberMerges: [],
      },
      loading: false, error: null, refetch: vi.fn(),
    }
  },
  useMutation: () => [mockMutate, { loading: false }],
  useLazyQuery: () => [vi.fn(), { data: undefined, loading: false }],
}))

vi.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({ isAuthenticated: true, user: { memberId: 9 }, logout: vi.fn() }),
  AuthProvider: ({ children }: { children: ReactNode }) => children,
}))
vi.mock('@/lib/hooks/use-user-role', () => ({
  useUserRole: () => ({
    ...roleMock,
    canAccessAdmin: true,
    canAccessFeature: () => true,
    isAuthenticated: true,
    loading: false,
    adminCategories: [],
    adminCategoryIds: [],
    adminGroupNames: [],
  }),
}))
vi.mock('@/components/layouts/admin-layout', () => ({
  AdminLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/components/auth/admin-protected-route', () => ({
  AdminProtectedRoute: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => <a href={href} {...props}>{children}</a>,
}))

import MembersPage from '@/app/(dashboard)/admin/members/page'

function openPhones() {
  fireEvent.click(screen.getAllByLabelText('Phone numbers of John Doe')[0])
  return screen.getByRole('dialog')
}

describe('Members page — phone numbers by role (F.12)', () => {
  beforeEach(() => {
    mockMutate.mockReset()
    mockMutate.mockResolvedValue({ data: { updateMember: { success: true, message: 'Updated' } } })
  })

  it('a treasurer sees the numbers read-only', () => {
    Object.assign(roleMock, { isStaff: true, isAdmin: false, isTreasurer: true })
    render(<MembersPage />)
    const dialog = openPhones()
    expect(within(dialog).getByText('0733 000 002')).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: /primary/ })).not.toBeInTheDocument()
    expect(within(dialog).queryByLabelText('New number')).not.toBeInTheDocument()
  })

  it("a treasurer's inline edit keeps the phone read-only and does not send it", async () => {
    Object.assign(roleMock, { isStaff: true, isAdmin: false, isTreasurer: true })
    render(<MembersPage />)
    fireEvent.click(screen.getAllByTitle('Edit')[0])
    const phone = screen.getAllByDisplayValue('254712345678')[0] as HTMLInputElement
    expect(phone).toHaveAttribute('readonly')
    fireEvent.click(screen.getAllByRole('button', { name: /^Save$/ })[0])
    await waitFor(() => expect(mockMutate).toHaveBeenCalled())
    expect(mockMutate.mock.calls[0][0].variables).not.toHaveProperty('phoneNumber')
  })

  it('an admin can still change numbers', () => {
    Object.assign(roleMock, { isStaff: true, isAdmin: true, isTreasurer: false })
    render(<MembersPage />)
    const dialog = openPhones()
    expect(within(dialog).getByRole('button', { name: 'Remove 0733 000 002' })).toBeInTheDocument()
    expect(within(dialog).getByLabelText('New number')).toBeInTheDocument()
  })

  it('a pastor (staff, not admin or treasurer) can change numbers', () => {
    Object.assign(roleMock, { isStaff: true, isAdmin: false, isTreasurer: false })
    render(<MembersPage />)
    const dialog = openPhones()
    expect(within(dialog).getByLabelText('New number')).toBeInTheDocument()
  })
})
