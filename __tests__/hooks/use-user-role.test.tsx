/**
 * useUserRole Hook Tests
 *
 * Covers the four primary role personas:
 *   1. Staff (admin / treasurer / pastor)  — can access EVERYTHING
 *   2. Content Admin                        — can only access "content"
 *   3. Category Admin                       — can only access contributions & overview
 *   4. Unauthenticated / default state
 *
 * FIRST: Fast (no network), Independent (MockedProvider per test)
 */

import { describe, it, expect } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { gql } from '@apollo/client'
import React from 'react'
import { useUserRole } from '@/lib/hooks/use-user-role'

// Must mirror the query document used by the hook EXACTLY (including isContentAdmin)
const GET_CURRENT_USER_ROLE = gql`
  query GetCurrentUserRole {
    currentUserRole {
      isAuthenticated
      isStaff
      isCategoryAdmin
      isGroupAdmin
      isContentAdmin
      canSendBulkMessage
      isRecorder
      canVoidReceipts
      isAdmin
      isTreasurer
      isClerk
      adminCategoryIds
      ledDepartmentIds
      writesReports
      adminGroupNames
      adminCategories {
        id
        name
        code
        description
      }
    }
  }
`

const makeWrapper =
  (mocks: Parameters<typeof MockedProvider>[0]['mocks']) =>
    ({ children }: { children: React.ReactNode }) => (
      <MockedProvider mocks={mocks} addTypename={false}>
        {children}
      </MockedProvider>
    )

// ─── Mock payloads ────────────────────────────────────────────────────────────

const staffRoleMock = {
  request: { query: GET_CURRENT_USER_ROLE },
  result: {
    data: {
      currentUserRole: {
        isAuthenticated: true,
        isStaff: true,
        isCategoryAdmin: false,
        isGroupAdmin: false,
        isContentAdmin: false,
        canSendBulkMessage: true,
        isRecorder: false,
        canVoidReceipts: false,
        isAdmin: false,
        isTreasurer: false,
        adminCategoryIds: [],
        ledDepartmentIds: [],
        writesReports: false,
        isClerk: false,
        adminGroupNames: [],
        adminCategories: [],
      },
    },
  },
}

const contentAdminMock = {
  request: { query: GET_CURRENT_USER_ROLE },
  result: {
    data: {
      currentUserRole: {
        isAuthenticated: true,
        isStaff: false,
        isCategoryAdmin: false,
        isGroupAdmin: false,
        isContentAdmin: true,
        canSendBulkMessage: false,
        isRecorder: false,
        canVoidReceipts: false,
        isAdmin: false,
        isTreasurer: false,
        adminCategoryIds: [],
        ledDepartmentIds: [],
        writesReports: false,
        isClerk: false,
        adminGroupNames: [],
        adminCategories: [],
      },
    },
  },
}

const categoryAdminMock = {
  request: { query: GET_CURRENT_USER_ROLE },
  result: {
    data: {
      currentUserRole: {
        isAuthenticated: true,
        isStaff: false,
        isCategoryAdmin: true,
        isGroupAdmin: false,
        isContentAdmin: false,
        canSendBulkMessage: false,
        isRecorder: false,
        canVoidReceipts: false,
        isAdmin: false,
        isTreasurer: false,
        adminCategoryIds: ['cat-1'],
        ledDepartmentIds: ['cat-1'],
        writesReports: false,
        isClerk: false,
        adminGroupNames: [],
        adminCategories: [{ id: 'cat-1', name: 'Tithe', code: 'TITHE', description: '' }],
      },
    },
  },
}

const unauthMock = {
  request: { query: GET_CURRENT_USER_ROLE },
  result: {
    data: {
      currentUserRole: {
        isAuthenticated: false,
        isStaff: false,
        isCategoryAdmin: false,
        isGroupAdmin: false,
        isContentAdmin: false,
        canSendBulkMessage: false,
        isRecorder: false,
        canVoidReceipts: false,
        isAdmin: false,
        isTreasurer: false,
        adminCategoryIds: [],
        ledDepartmentIds: [],
        writesReports: false,
        isClerk: false,
        adminGroupNames: [],
        adminCategories: [],
      },
    },
  },
}

const groupAdminMock = {
  request: { query: GET_CURRENT_USER_ROLE },
  result: {
    data: {
      currentUserRole: {
        isAuthenticated: true,
        isStaff: false,
        isCategoryAdmin: false,
        isGroupAdmin: true,
        isContentAdmin: false,
        canSendBulkMessage: true,
        isRecorder: false,
        canVoidReceipts: false,
        isAdmin: false,
        isTreasurer: false,
        adminCategoryIds: [],
        ledDepartmentIds: [],
        writesReports: false,
        isClerk: false,
        adminGroupNames: ['Youth'],
        adminCategories: [],
      },
    },
  },
}

function roleMock(overrides: Record<string, unknown>) {
  return {
    request: { query: GET_CURRENT_USER_ROLE },
    result: {
      data: {
        currentUserRole: {
          isAuthenticated: true,
          isStaff: false,
          isCategoryAdmin: false,
          isGroupAdmin: false,
          isContentAdmin: false,
          canSendBulkMessage: false,
          isRecorder: false,
          canVoidReceipts: false,
          isAdmin: false,
          isTreasurer: false,
          adminCategoryIds: [],
          ledDepartmentIds: [],
          writesReports: false,
          isClerk: false,
          adminGroupNames: [],
          adminCategories: [],
          ...overrides,
        },
      },
    },
  }
}

const pureRecorderMock = roleMock({ isRecorder: true })
const staffRecorderMock = roleMock({ isStaff: true, isRecorder: true, canVoidReceipts: true, canSendBulkMessage: true })

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('useUserRole', () => {
  it('returns loading=true initially before data arrives', () => {
    const { result } = renderHook(() => useUserRole(), {
      wrapper: makeWrapper([staffRoleMock]),
    })
    expect(result.current.loading).toBe(true)
  })

  // ── Staff (Admin / Pastor / Treasurer) ─────────────────────────────────────
  describe('staff user — admin, pastor, or treasurer', () => {
    it('sets isStaff=true', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([staffRoleMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.isStaff).toBe(true)
    })

    it('sets canAccessAdmin=true', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([staffRoleMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessAdmin).toBe(true)
    })

    it('sets isContentAdmin=false (staff is separate from content_admin role)', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([staffRoleMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.isContentAdmin).toBe(false)
    })

    it('canAccessContent=true — staff can change ALL content', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([staffRoleMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessContent).toBe(true)
    })

    it('canAccessFeature("members") returns true', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([staffRoleMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('members')).toBe(true)
    })

    it('canAccessFeature("reports") returns true', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([staffRoleMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('reports')).toBe(true)
    })

    it('canAccessFeature("content") returns true — staff sees everything', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([staffRoleMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('content')).toBe(true)
    })

    it('canAccessFeature("contributions") returns true', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([staffRoleMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('contributions')).toBe(true)
    })

    it('canAccessFeature("department-reports") returns true (DR-6)', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([staffRoleMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('department-reports')).toBe(true)
    })

    it('canAccessFeature("c2b-transactions") returns true', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([staffRoleMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('c2b-transactions')).toBe(true)
    })
  })

  // ── Content Admin ──────────────────────────────────────────────────────────
  describe('content admin user', () => {
    it('sets isContentAdmin=true', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([contentAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.isContentAdmin).toBe(true)
    })

    it('sets isStaff=false', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([contentAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.isStaff).toBe(false)
    })

    it('canAccessAdmin=true — content admin CAN enter the panel', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([contentAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessAdmin).toBe(true)
    })

    it('canAccessContent=true — content admin can change content', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([contentAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessContent).toBe(true)
    })

    it('canAccessFeature("content") returns true', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([contentAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('content')).toBe(true)
    })

    it('canAccessFeature("members") returns false — content admin cannot manage members', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([contentAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('members')).toBe(false)
    })

    it('canAccessFeature("contributions") returns false — content admin cannot see contributions', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([contentAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('contributions')).toBe(false)
    })

    it('canAccessFeature("reports") returns false — content admin cannot generate reports', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([contentAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('reports')).toBe(false)
    })

    it('canAccessFeature("c2b-transactions") returns false', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([contentAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('c2b-transactions')).toBe(false)
    })

    it('canAccessFeature("department-reports") returns false (DR-6)', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([contentAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('department-reports')).toBe(false)
    })
  })

  // ── Category Admin ─────────────────────────────────────────────────────────
  describe('category admin user', () => {
    it('sets isCategoryAdmin=true', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([categoryAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.isCategoryAdmin).toBe(true)
    })

    it('sets isContentAdmin=false', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([categoryAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.isContentAdmin).toBe(false)
    })

    it('canAccessFeature("contributions") returns true', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([categoryAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('contributions')).toBe(true)
    })

    it('canAccessFeature("overview") returns true', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([categoryAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('overview')).toBe(true)
    })

    it('canAccessFeature("members") returns false', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([categoryAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('members')).toBe(false)
    })

    it('canAccessFeature("content") returns false — category admin cannot manage content', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([categoryAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('content')).toBe(false)
    })

    it('canAccessFeature("department-reports") returns true — leaders write their report (DR-6)', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([categoryAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('department-reports')).toBe(true)
    })

    it('populates adminCategories list', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([categoryAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.adminCategories).toHaveLength(1)
      expect(result.current.adminCategories[0].name).toBe('Tithe')
    })
  })

  // ── Group Admin ────────────────────────────────────────────────────────────
  describe('group admin user', () => {
    it('sets isGroupAdmin=true', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([groupAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.isGroupAdmin).toBe(true)
    })

    it('can access contributions, overview, and reports', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([groupAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('overview')).toBe(true)
      expect(result.current.canAccessFeature('contributions')).toBe(true)
      expect(result.current.canAccessFeature('members')).toBe(false)
      expect(result.current.canAccessFeature('reports')).toBe(true)
      expect(result.current.canAccessFeature('categories')).toBe(false)
      expect(result.current.canAccessFeature('groups')).toBe(false)
      expect(result.current.canAccessFeature('content')).toBe(false)
    })

    it('returns adminGroupNames for scoped UI selection', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([groupAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.adminGroupNames).toEqual(['Youth'])
    })
  })

  // ── Unauthenticated / defaults ─────────────────────────────────────────────
  describe('unauthenticated / defaults', () => {
    it('returns isAuthenticated=false', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([unauthMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.isAuthenticated).toBe(false)
    })

    it('returns isStaff=false', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([unauthMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.isStaff).toBe(false)
    })

    it('returns isContentAdmin=false', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([unauthMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.isContentAdmin).toBe(false)
    })

    it('returns canAccessContent=false', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([unauthMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessContent).toBe(false)
    })

    it('returns canAccessAdmin=false', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([unauthMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessAdmin).toBe(false)
    })

    it('returns empty adminCategories', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([unauthMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.adminCategories).toHaveLength(0)
    })
  })
  // ── Recorder (T2.4) ────────────────────────────────────────────────────────
  describe('recorder', () => {
    it('pure recorder: isRecorder=true, isPureRecorder=true, canVoidReceipts=false', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([pureRecorderMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.isRecorder).toBe(true)
      expect(result.current.isPureRecorder).toBe(true)
      expect(result.current.canVoidReceipts).toBe(false)
      expect(result.current.canAccessAdmin).toBe(false)
    })

    it('pure recorder can only access the "record" feature', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([pureRecorderMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.canAccessFeature('record')).toBe(true)
      for (const f of ['overview', 'contributions', 'members', 'reports', 'expenses', 'messaging', 'content', 'c2b-transactions', 'catch-up-windows', 'department-reports'] as const) {
        expect(result.current.canAccessFeature(f)).toBe(false)
      }
    })

    it('staff who also hold recorder are not pure recorders and keep everything', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([staffRecorderMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.isPureRecorder).toBe(false)
      expect(result.current.canVoidReceipts).toBe(true)
      expect(result.current.canAccessFeature('record')).toBe(true)
      expect(result.current.canAccessFeature('reports')).toBe(true)
    })

    it('staff without the recorder role can still access "record" (RR-9)', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([staffRoleMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.isRecorder).toBe(false)
      expect(result.current.canAccessFeature('record')).toBe(true)
    })

    it('non-recorder members cannot access "record"', async () => {
      const { result } = renderHook(() => useUserRole(), {
        wrapper: makeWrapper([categoryAdminMock]),
      })
      await waitFor(() => expect(result.current.loading).toBe(false))
      expect(result.current.isPureRecorder).toBe(false)
      expect(result.current.canAccessFeature('record')).toBe(false)
    })
  })
})

// F3: merging members is for an admin or a treasurer, not every staff role.
describe('canAccessFeature("member-merge")', () => {
  const withRole = (overrides: Record<string, boolean>) => ({
    request: { query: GET_CURRENT_USER_ROLE },
    result: {
      data: {
        currentUserRole: { ...staffRoleMock.result.data.currentUserRole, ...overrides },
      },
    },
  })

  it.each([
    ['admin', { isAdmin: true }, true],
    ['treasurer', { isTreasurer: true }, true],
    ['pastor (staff, neither admin nor treasurer)', {}, false],
    ['recorder', { isStaff: false, isRecorder: true }, false],
  ])('%s → %s', async (_label, overrides, allowed) => {
    const { result } = renderHook(() => useUserRole(), {
      wrapper: makeWrapper([withRole(overrides)]),
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.canAccessFeature('member-merge')).toBe(allowed)
  })
})

// R4: the clerk reads every yearly department report and nothing else.
describe('clerk role (R4)', () => {
  it('a clerk who is nothing else is a pure clerk with only department reports', async () => {
    const { result } = renderHook(() => useUserRole(), {
      wrapper: makeWrapper([roleMock({ isClerk: true })]),
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.isClerk).toBe(true)
    expect(result.current.isPureClerk).toBe(true)
    expect(result.current.isStaff).toBe(false)
    expect(result.current.canAccessFeature('department-reports')).toBe(true)
    for (const f of ['overview', 'contributions', 'members', 'reports', 'expenses', 'messaging', 'content', 'c2b-transactions', 'record', 'receipts', 'campaigns', 'pledges', 'categories', 'category-admins', 'leaders'] as const) {
      expect(result.current.canAccessFeature(f)).toBe(false)
    }
  })

  it('a named report writer (ADR-0024) reaches department reports and nothing else', async () => {
    const { result } = renderHook(() => useUserRole(), {
      wrapper: makeWrapper([roleMock({ writesReports: true })]),
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.writesReports).toBe(true)
    expect(result.current.canAccessFeature('department-reports')).toBe(true)
    expect(result.current.canAccessAdmin).toBe(false)
    for (const f of ['overview', 'contributions', 'members', 'expenses', 'c2b-transactions'] as const) {
      expect(result.current.canAccessFeature(f)).toBe(false)
    }
  })

  it('a clerk who is also a report writer is not a pure clerk', async () => {
    const { result } = renderHook(() => useUserRole(), {
      wrapper: makeWrapper([roleMock({ isClerk: true, writesReports: true })]),
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.isPureClerk).toBe(false)
  })

  it('a clerk who also leads a department is not a pure clerk', async () => {
    const { result } = renderHook(() => useUserRole(), {
      wrapper: makeWrapper([roleMock({ isClerk: true, ledDepartmentIds: ['7'] })]),
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.isClerk).toBe(true)
    expect(result.current.isPureClerk).toBe(false)
  })

  it('a clerk who is also a category admin keeps the category-admin features', async () => {
    const { result } = renderHook(() => useUserRole(), {
      wrapper: makeWrapper([roleMock({ isClerk: true, isCategoryAdmin: true, adminCategoryIds: ['1'] })]),
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.isPureClerk).toBe(false)
    expect(result.current.canAccessFeature('contributions')).toBe(true)
    expect(result.current.canAccessFeature('department-reports')).toBe(true)
  })

  it('staff who also hold clerk are not pure clerks', async () => {
    const { result } = renderHook(() => useUserRole(), {
      wrapper: makeWrapper([roleMock({ isStaff: true, isClerk: true })]),
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.isPureClerk).toBe(false)
    expect(result.current.canAccessFeature('members')).toBe(true)
  })

  it('a plain member is not a clerk', async () => {
    const { result } = renderHook(() => useUserRole(), {
      wrapper: makeWrapper([roleMock({})]),
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.isClerk).toBe(false)
    expect(result.current.isPureClerk).toBe(false)
    expect(result.current.canAccessFeature('department-reports')).toBe(false)
  })
})
