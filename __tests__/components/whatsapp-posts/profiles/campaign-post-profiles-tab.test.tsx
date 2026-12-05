/** S6 + ADR-0023: a campaign's WhatsApp posts tab — Posting card, pick profiles, preview, send now, history. */
import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MockedProvider, type MockedResponse } from '@apollo/client/testing/react'
import React from 'react'

const { toast } = vi.hoisted(() => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('sonner', () => ({ toast }))
const role = vi.hoisted(() => ({ isAdmin: true, loading: false }))
vi.mock('@/lib/hooks/use-user-role', () => ({ useUserRole: () => role }))

import { CampaignPostProfilesTab } from '@/components/whatsapp-posts/profiles/campaign-post-profiles-tab'
import { GET_CAMPAIGN } from '@/lib/graphql/fundraising/campaigns'
import {
  GET_CAMPAIGN_POST_HISTORY,
  GET_CAMPAIGN_POST_PROFILES,
  GET_POST_PROFILES,
  PREVIEW_CAMPAIGN_POST,
  SEND_CAMPAIGN_POST_NOW,
  SET_CAMPAIGN_POST_PROFILES,
} from '@/lib/graphql/post-profiles'
import { GET_CAMPAIGN_POSTING_STATE } from '@/lib/graphql/whatsapp-posting'

import { campaign as campaignFixture } from '../../campaigns/s1_ui_a/fixtures'
import { decision, postingState } from '../../../lib/whatsapp-posts/fixtures'

afterEach(() => {
  cleanup()
  toast.success.mockReset()
  toast.error.mockReset()
})

const GROUP = '120363000000000001@g.us'
const state = (o: Record<string, unknown> = {}) => ({
  __typename: 'CampaignPostProfilesType', campaignId: '9', totalsProfileId: null, listProfileId: null,
  totalsPostingEnabled: true, listPostingEnabled: false, campaignGroupId: GROUP,
  effectiveTotalsProfile: { __typename: 'WhatsAppPostProfileType', id: '1', name: 'Church default — daily totals' },
  effectiveListProfile: { __typename: 'WhatsAppPostProfileType', id: '2', name: 'Church default — long list' },
  ...o,
})
const profile = (id: string, name: string, kind: string, isChurchDefault = false) => ({
  __typename: 'WhatsAppPostProfileType', id, name, kind, scheduleKind: 'daily', intervalMinutes: 60, windowStart: '08:00',
  windowEnd: '20:00', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], fixedTimes: [], finalPostTime: '21:00', onlyWhenChanged: true,
  postWhenZero: false, layout: [], introText: '', closingText: '', groupId: '', isChurchDefault, departmentId: null,
  departmentName: null, listSort: 'amount_desc', listShowAmounts: true, listIncludeGuests: true, usedByCampaigns: 0,
  canEdit: true,
})

const campaignMock: MockedResponse = {
  request: { query: GET_CAMPAIGN, variables: { id: '9' } },
  result: { data: { campaign: campaignFixture({ id: '9', categoryId: '3', whatsappGroupId: GROUP }) } },
  maxUsageCount: 5,
}
const stateMock = (s = state()): MockedResponse => ({
  request: { query: GET_CAMPAIGN_POST_PROFILES, variables: { campaignId: '9' } },
  result: { data: { campaignPostProfiles: s } },
  maxUsageCount: 5,
})
const profilesMock: MockedResponse = {
  request: { query: GET_POST_PROFILES, variables: { departmentId: '3' } },
  result: { data: { whatsappPostProfiles: [
    profile('1', 'Church default — daily totals', 'totals', true), profile('2', 'Church default — long list', 'list', true),
    profile('5', 'Nightly list', 'list'),
  ] } },
  maxUsageCount: 5,
}
const historyMock = (rows: unknown[] = []): MockedResponse => ({
  request: { query: GET_CAMPAIGN_POST_HISTORY, variables: { campaignId: '9', limit: 20 } },
  result: { data: { campaignPostHistory: rows } },
  maxUsageCount: 5,
})

const postingMock = (s = postingState()): MockedResponse => ({
  request: { query: GET_CAMPAIGN_POSTING_STATE, variables: { campaignId: '9' } },
  result: { data: { campaignPostingState: s } },
  maxUsageCount: 5,
})

function renderTab(mocks: MockedResponse[], posting = postingMock()) {
  return render(<MockedProvider mocks={[posting, ...mocks]}><CampaignPostProfilesTab campaignId="9" /></MockedProvider>)
}

describe('CampaignPostProfilesTab', () => {
  it('shows the Posting card, then both posts with the church defaults and what the server says', async () => {
    renderTab([campaignMock, stateMock(), profilesMock, historyMock()])
    expect(await screen.findByTestId('campaign-posting')).toBeInTheDocument()
    const list = await screen.findByTestId('post-card-list')
    expect(await within(list).findByText('Off')).toBeInTheDocument()
    expect(within(list).queryByRole('switch')).toBeNull()  // switched only on the Posting card
    await waitFor(() => expect(within(list).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Church default (Church default — long list)', 'Nightly list']))
    expect(within(screen.getByTestId('post-card-totals')).getByText('On')).toBeInTheDocument()
    expect(screen.getByText('Nothing posted yet.')).toBeInTheDocument()
  })

  it('attaches a long-list profile, sending only the profile', async () => {
    const save: MockedResponse = {
      request: { query: SET_CAMPAIGN_POST_PROFILES, variables: { campaignId: '9', listProfileId: '5' } },
      result: { data: { setCampaignPostProfiles: { success: true, message: 'WhatsApp posts for this campaign saved.' } } },
    }
    renderTab([campaignMock, stateMock(), profilesMock, historyMock(), save,
      stateMock(state({ listProfileId: '5', listPostingEnabled: true })), historyMock()])
    const list = await screen.findByTestId('post-card-list')
    await waitFor(() => expect(within(list).getAllByRole('option')).toHaveLength(2))
    fireEvent.change(within(list).getByLabelText('Profile'), { target: { value: '5' } })
    fireEvent.click(within(list).getByRole('button', { name: /Save/ }))
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('WhatsApp posts for this campaign saved.'))
  })

  it('previews every part and sends now', async () => {
    const preview: MockedResponse = {
      request: { query: PREVIEW_CAMPAIGN_POST, variables: { campaignId: '9', profileId: '2' } },
      result: { data: { previewCampaignPost: { parts: ['(1/2) Kamau – 1,000', '(2/2) Wanjiru – 500'], groupId: GROUP,
        nextSlotAt: '2026-11-16T21:00:00+03:00' } } },
    }
    const send: MockedResponse = {
      request: { query: SEND_CAMPAIGN_POST_NOW, variables: { campaignId: '9', profileId: '2' } },
      result: { data: { sendCampaignPostNow: { success: true, message: 'Posted to the WhatsApp group.' } } },
    }
    renderTab([campaignMock, stateMock(), profilesMock, historyMock(), preview, send, stateMock(), historyMock()])
    const list = await screen.findByTestId('post-card-list')
    fireEvent.click(within(list).getByRole('button', { name: /Preview/ }))
    const parts = await within(list).findAllByTestId('post-preview-part')
    expect(parts.map((p) => p.textContent)).toEqual(['(1/2) Kamau – 1,000', '(2/2) Wanjiru – 500'])
    expect(within(list).getByText(/2 parts/)).toBeInTheDocument()
    fireEvent.click(within(list).getByRole('button', { name: /Send now/ }))
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Posted to the WhatsApp group.'))
  })

  it('lists the post history', async () => {
    renderTab([campaignMock, stateMock(), profilesMock, historyMock([{
      __typename: 'CampaignPostLogType', at: '2026-11-16T21:00:00+03:00', kind: 'list', profileName: 'Nightly list',
      groupId: GROUP, parts: 3, contributorCount: 400, totalAmount: '120000.00', status: 'sent', error: '',
    }])])
    const row = await screen.findByTestId('post-history-row')
    expect(row).toHaveTextContent('Long list')
    expect(row).toHaveTextContent('Nightly list')
    expect(row).toHaveTextContent('400')
    expect(row).toHaveTextContent('120,000')
    expect(row).toHaveTextContent('sent')
  })

  it('has the tagging switch on the Posting card, says the long list never tags, and links admins to the church', async () => {
    renderTab([campaignMock, stateMock(), profilesMock, historyMock()],
      postingMock(postingState({ tagging: decision() })))
    const card = await screen.findByTestId('campaign-posting')
    expect(await within(card).findByRole('switch', { name: 'Tag givers in the shout-out' })).toBeChecked()
    expect(card).toHaveTextContent('The long list never tags.')
    expect(within(card).getByRole('link', { name: 'WhatsApp posts' })).toHaveAttribute('href', '/admin/whatsapp-posts')
    expect(screen.getByTestId('post-card-list')).toHaveTextContent('Givers are named, never tagged.')
    expect(screen.queryByTestId('campaign-tagging')).toBeNull()
  })

  it('warns when the campaign has no group', async () => {
    renderTab([campaignMock, stateMock(state({ campaignGroupId: '' })), profilesMock, historyMock()])
    expect(await screen.findByText(/This campaign has no WhatsApp group/)).toBeInTheDocument()
  })
})
