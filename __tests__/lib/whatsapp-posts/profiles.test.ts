/** S6: post profile drafts and mutation inputs (pure). */
import { describe, it, expect } from 'vitest'

import { newDraft, ownerLabel, toDraft, toProfileInput } from '@/lib/whatsapp-posts/profiles'
import type { PostProfile } from '@/lib/graphql/post-profiles'

const BLOCKS = [
  { block: 'header', enabled: false, label: 'Header', description: 'Title' },
  { block: 'total_today', enabled: false, label: 'Today', description: 'Total today' },
]

const profile = (o: Partial<PostProfile> = {}): PostProfile => ({
  id: '4', name: 'Nightly', kind: 'list', scheduleKind: 'daily', intervalMinutes: 60, windowStart: '08:00',
  windowEnd: '20:00', daysOfWeek: [0, 1, 2], fixedTimes: [], finalPostTime: '21:00', onlyWhenChanged: true,
  postWhenZero: false, layout: [], introText: 'Hi', closingText: '', groupId: '', isChurchDefault: false,
  departmentId: '7', departmentName: 'Youth', listSort: 'name', listShowAmounts: false, listIncludeGuests: true,
  usedByCampaigns: 2, canEdit: true, ...o,
})

describe('post profile drafts', () => {
  it('starts a list profile at 21:00 and a totals profile at 20:00 with every block on', () => {
    const list = newDraft('list', BLOCKS)
    const totals = newDraft('totals', BLOCKS, '3')
    expect(list.settings.finalPostTime).toBe('21:00')
    expect(totals.settings.finalPostTime).toBe('20:00')
    expect(totals.departmentId).toBe('3')
    expect(totals.settings.layout.map((b) => b.enabled)).toEqual([true, true])
  })

  it('reads a profile back into the editor', () => {
    const draft = toDraft(profile(), BLOCKS)
    expect([draft.name, draft.kind, draft.listSort, draft.listShowAmounts]).toEqual(['Nightly', 'list', 'name', false])
    expect(draft.settings.daysOfWeek).toEqual([0, 1, 2])
  })

  it('sends list options for a list and the layout for totals, kind and owner only on create', () => {
    const listInput = toProfileInput(toDraft(profile(), BLOCKS), { create: false })
    expect(listInput).toMatchObject({ name: 'Nightly', listSort: 'name', listShowAmounts: false })
    expect(listInput).not.toHaveProperty('layout')
    expect(listInput).not.toHaveProperty('kind')
    const totals = { ...newDraft('totals', BLOCKS), name: '  Hourly  ' }
    const created = toProfileInput(totals, { create: true })
    expect(created).toMatchObject({ name: 'Hourly', kind: 'totals', departmentId: null })
    expect(created.layout).toEqual([{ block: 'header', enabled: true }, { block: 'total_today', enabled: true }])
    expect(created).not.toHaveProperty('listSort')
  })

  it('names the owner', () => {
    expect(ownerLabel({ departmentName: 'Youth' })).toBe('Youth department')
    expect(ownerLabel({ departmentName: null })).toBe('Church')
  })
})
