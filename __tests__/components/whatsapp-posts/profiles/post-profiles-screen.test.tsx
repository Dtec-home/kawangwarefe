/** S6: the post profiles page — list by kind, create, refusals, delete. */
import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MockedProvider, type MockedResponse } from '@apollo/client/testing/react'
import React from 'react'

const { toast, role } = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
  role: { isAdmin: true, adminCategories: [] as { id: string; name: string }[] },
}))
vi.mock('sonner', () => ({ toast }))
vi.mock('@/lib/hooks/use-user-role', () => ({ useUserRole: () => role }))
vi.mock('@/components/whatsapp/whatsapp-group-picker', () => import('../../whatsapp/picker-stub'))

import { PostProfilesScreen } from '@/components/whatsapp-posts/profiles/post-profiles-screen'
import {
  CREATE_POST_PROFILE,
  DELETE_POST_PROFILE,
  GET_POST_BLOCKS,
  GET_POST_PROFILES,
  type PostProfile,
} from '@/lib/graphql/post-profiles'

afterEach(() => {
  cleanup()
  toast.success.mockReset()
  toast.error.mockReset()
  role.isAdmin = true
  role.adminCategories = []
})

const profile = (o: Partial<PostProfile> = {}): PostProfile & { __typename: string } => ({
  __typename: 'WhatsAppPostProfileType',
  id: '1', name: 'Church default — daily totals', kind: 'totals', scheduleKind: 'daily', intervalMinutes: 60,
  windowStart: '08:00', windowEnd: '20:00', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], fixedTimes: [], finalPostTime: '23:50',
  onlyWhenChanged: true, postWhenZero: false, layout: [], introText: '', closingText: '', groupId: '',
  isChurchDefault: true, departmentId: null, departmentName: null, listSort: 'amount_desc', listShowAmounts: true,
  listIncludeGuests: true, usedByCampaigns: 0, canEdit: true, ...o,
})

const NIGHTLY = profile({ id: '5', name: 'Nightly list', kind: 'list', finalPostTime: '21:00', isChurchDefault: false,
  usedByCampaigns: 2 })
const listMock = (profiles: PostProfile[]): MockedResponse => ({
  request: { query: GET_POST_PROFILES, variables: {} },
  result: { data: { whatsappPostProfiles: profiles } },
  maxUsageCount: 5,
})
const blocksMock: MockedResponse = {
  request: { query: GET_POST_BLOCKS },
  result: { data: { whatsappPostBlocks: [] } },
  maxUsageCount: 5,
}

function renderScreen(mocks: MockedResponse[]) {
  return render(<MockedProvider mocks={mocks}><PostProfilesScreen /></MockedProvider>)
}

describe('PostProfilesScreen', () => {
  it('lists profiles by kind with owner, schedule, group and use', async () => {
    renderScreen([listMock([profile(), NIGHTLY]), blocksMock])
    const lists = await screen.findByRole('list', { name: 'Long list profiles' })
    const row = within(lists).getByTestId('post-profile-row')
    expect(row).toHaveTextContent('Nightly list')
    expect(row).toHaveTextContent('Church')
    expect(row).toHaveTextContent("The campaign's own group")
    expect(row).toHaveTextContent('Used by 2 campaigns')
    const totals = screen.getByRole('list', { name: 'Daily totals profiles' })
    expect(within(totals).getByText('Church default')).toBeInTheDocument()
    expect(within(totals).queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument()
  })

  it('creates a long-list profile and shows a refusal in plain words', async () => {
    const input = {
      name: 'Youth list', scheduleKind: 'daily', intervalMinutes: 60, windowStart: '08:00', windowEnd: '20:00',
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6], fixedTimes: [], finalPostTime: '21:00', onlyWhenChanged: true,
      postWhenZero: false, introText: '', closingText: '', groupId: '', listSort: 'amount_desc',
      listShowAmounts: true, listIncludeGuests: true, kind: 'list', departmentId: null,
    }
    const refused: MockedResponse = {
      request: { query: CREATE_POST_PROFILE, variables: { input } },
      result: { data: { createWhatsappPostProfile: { success: false, message: 'There is already a profile called "Youth list".', profile: null } } },
    }
    const created: MockedResponse = {
      request: { query: CREATE_POST_PROFILE, variables: { input } },
      result: { data: { createWhatsappPostProfile: { success: true, message: 'Post profile saved.', profile: { ...NIGHTLY, name: 'Youth list' } } } },
    }
    renderScreen([listMock([profile()]), blocksMock, refused, created])
    fireEvent.click(await screen.findByRole('button', { name: /Long-list profile/ }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Youth list' } })
    fireEvent.click(within(dialog).getByRole('button', { name: /Save profile/ }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('already a profile called')
    fireEvent.click(within(dialog).getByRole('button', { name: /Save profile/ }))
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Post profile saved.'))
  })

  it('does not save without a name', async () => {
    renderScreen([listMock([]), blocksMock])
    fireEvent.click(await screen.findByRole('button', { name: /Totals profile/ }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: /Save profile/ }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Give the profile a name.')
  })

  it('offers a department admin only their departments and no church default switch', async () => {
    role.isAdmin = false
    role.adminCategories = [{ id: '7', name: 'Youth' }]
    renderScreen([listMock([]), blocksMock])
    fireEvent.click(await screen.findByRole('button', { name: /Long-list profile/ }))
    const dialog = await screen.findByRole('dialog')
    const owner = within(dialog).getByLabelText('Belongs to') as HTMLSelectElement
    expect(Array.from(owner.options).map((o) => o.text)).toEqual(['Youth department'])
    expect(within(dialog).queryByRole('switch', { name: 'Church default' })).not.toBeInTheDocument()
  })

  it('refuses to delete a profile in use with the server message', async () => {
    const del: MockedResponse = {
      request: { query: DELETE_POST_PROFILE, variables: { id: '5' } },
      result: { data: { deleteWhatsappPostProfile: { success: false, message: 'In use by 2 campaigns.' } } },
    }
    renderScreen([listMock([NIGHTLY]), blocksMock, del])
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Nightly list' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('In use by 2 campaigns.'))
  })
})
