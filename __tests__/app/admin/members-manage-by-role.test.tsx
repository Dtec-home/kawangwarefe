/**
 * Members page — member management by role (MP-11 F.12b).
 *
 * Backend (api_schema/member_mutations.py): createMember, updateMember and
 * toggleMemberStatus need admin or pastor (MemberPermissions.can_manage);
 * deleteMember needs admin. A treasurer is not offered what is refused.
 */
import type { ReactNode } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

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
        contributionCategories: [{ id: '5', name: 'Welfare', code: 'WELF', tracksMemberIdentifier: true, identifierLabel: 'Welfare No.', identifierFormat: '' }],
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


const as = (r: { isAdmin: boolean; isTreasurer: boolean }) => Object.assign(roleMock, { isStaff: true, ...r })

async function openMenu() {
  fireEvent.pointerDown(screen.getAllByRole('button', { name: 'More actions for John Doe' })[0], { button: 0, ctrlKey: false })
  return screen.queryAllByRole('menuitem')
}

describe('Members page — management by role (F.12b)', () => {
  beforeEach(() => mockMutate.mockReset())

  it('a treasurer gets no Add member, no Edit, no Activate/Deactivate, no Delete', async () => {
    as({ isAdmin: false, isTreasurer: true })
    render(<MembersPage />)
    expect(screen.queryByRole('button', { name: /Add Member/ })).not.toBeInTheDocument()
    expect(screen.queryAllByTitle('Edit')).toHaveLength(0)
    expect(screen.queryByRole('button', { name: /^Edit$/ })).not.toBeInTheDocument()
    // F.12c: assignRole/removeRole, setMemberGroups and the department-number
    // mutations are admin or pastor too.
    expect(screen.queryAllByTitle('Manage Roles')).toHaveLength(0)
    expect(screen.queryAllByTitle('Manage Groups')).toHaveLength(0)
    expect(screen.queryAllByTitle('Department numbers')).toHaveLength(0)
    // importMembers is any staff (PermissionChecker.is_staff): Import stays.
    expect(screen.getByText('Import')).toBeInTheDocument()
    const items = (await openMenu()).map((i) => i.textContent)
    expect(items.some((t) => /Merge/.test(t ?? ''))).toBe(true)
    expect(items.some((t) => /Deactivate|Activate|Delete/.test(t ?? ''))).toBe(false)
  })

  it('a pastor may add, edit and deactivate, but not delete (admin only)', async () => {
    as({ isAdmin: false, isTreasurer: false })
    render(<MembersPage />)
    expect(screen.getByRole('button', { name: /Add Member/ })).toBeInTheDocument()
    expect(screen.getAllByTitle('Edit').length).toBeGreaterThan(0)
    expect(screen.getAllByTitle('Manage Roles').length).toBeGreaterThan(0)
    expect(screen.getAllByTitle('Manage Groups').length).toBeGreaterThan(0)
    expect(screen.getAllByTitle('Department numbers').length).toBeGreaterThan(0)
    const items = (await openMenu()).map((i) => i.textContent)
    expect(items.some((t) => /Deactivate/.test(t ?? ''))).toBe(true)
    expect(items.some((t) => /Delete/.test(t ?? ''))).toBe(false)
  })

  it('an admin gets every control', async () => {
    as({ isAdmin: true, isTreasurer: false })
    render(<MembersPage />)
    expect(screen.getByRole('button', { name: /Add Member/ })).toBeInTheDocument()
    expect(screen.getAllByTitle('Edit').length).toBeGreaterThan(0)
    const items = (await openMenu()).map((i) => i.textContent)
    expect(items.some((t) => /Deactivate/.test(t ?? ''))).toBe(true)
    expect(items.some((t) => /Delete/.test(t ?? ''))).toBe(true)
  })
})
