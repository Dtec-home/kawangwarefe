/**
 * S7 (ADR-0021): scope, count-from and "keep in both" on the campaign form,
 * the preview numbers, and the "Shares money with" note.
 */
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import React from 'react'
import { MockedProvider, type MockedResponse } from '@apollo/client/testing/react'

vi.mock('@/components/campaigns/admin/form/use-campaign-departments', () => ({
  useCampaignDepartments: () => ({ departments: [{ id: '3', name: 'COMBINED', code: 'COMB' }] }),
  useDepartmentPurposes: () => [{ id: '7', name: 'LCB', isActive: true }],
}))

import { CampaignForm } from '@/components/campaigns/admin/form/campaign-form'
import {
  EMPTY_CAMPAIGN_FORM,
  campaignFormSchema,
  campaignToFormValues,
  toCampaignInput,
  type CampaignFormValues,
} from '@/components/campaigns/admin/form/campaign-form-schema'
import { SharesMoneyNote, sharesMoneyText } from '@/components/campaigns/admin/counting/shares-money-note'
import { GET_CAMPAIGN_SCOPE_ENABLED, GET_CAMPAIGN_SCOPE_PREVIEW } from '@/lib/graphql/fundraising/campaign-scope'
import type { Campaign } from '@/lib/types/fundraising'

const valid: CampaignFormValues = {
  ...EMPTY_CAMPAIGN_FORM,
  title: 'LCB drive',
  categoryId: '3',
  targetAmount: '5000',
  paybillCode: 'LCBD',
}

const scope = (enabled: boolean): MockedResponse => ({
  request: { query: GET_CAMPAIGN_SCOPE_ENABLED },
  result: { data: { campaignScopeEnabled: enabled } },
  maxUsageCount: 10,
})

const preview = (alsoInDepartmentCampaign: boolean, after: string): MockedResponse => ({
  request: {
    query: GET_CAMPAIGN_SCOPE_PREVIEW,
    variables: {
      categoryId: '3', purposeId: '7', countingMode: 'PURPOSE', countFromMode: 'ALL', countFromDate: null,
      alsoInDepartmentCampaign, excludeCampaignId: null,
    },
  },
  result: {
    data: {
      campaignScopePreview: {
        startingTotal: '1500.00', startingCount: 2,
        departmentCampaign: { id: '1', title: 'Combined drive', __typename: 'CampaignRefType' },
        departmentTotalNow: '2000.00', departmentTotalAfter: after, conflict: '',
        __typename: 'CampaignScopePreview',
      },
    },
  },
  maxUsageCount: 10,
})

function renderForm(ui: React.ReactElement, mocks: MockedResponse[]) {
  return render(<MockedProvider mocks={mocks}>{ui}</MockedProvider>)
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('toCampaignInput (ADR-0021 fields)', () => {
  const purpose: CampaignFormValues = { ...valid, purposeId: '7', countingMode: 'PURPOSE', countFromMode: 'DATE',
    countFromDate: '2026-12-01', alsoInDepartmentCampaign: true }

  it('sends scope, count-from and the overlap while the switch is on', () => {
    expect(toCampaignInput(purpose, { scopeEnabled: true })).toMatchObject({
      countingMode: 'PURPOSE', purposeId: '7', countFromMode: 'DATE', countFromDate: '2026-12-01',
      alsoInDepartmentCampaign: true,
    })
  })

  it('leaves them out while the switch is off, so the backend keeps today’s behaviour', () => {
    const input = toCampaignInput({ ...valid, countingMode: 'DEPARTMENT' })
    expect(input).not.toHaveProperty('countFromMode')
    expect(input).not.toHaveProperty('alsoInDepartmentCampaign')
  })

  it('drops the date unless counting from a date, and the overlap unless a purpose campaign', () => {
    expect(toCampaignInput({ ...purpose, countFromMode: 'ALL' }, { scopeEnabled: true }).countFromDate).toBeNull()
    expect(toCampaignInput({ ...purpose, countingMode: 'DEPARTMENT', purposeId: '' }, { scopeEnabled: true })
      .alsoInDepartmentCampaign).toBe(false)
  })

  it('sends nothing for them once approved', () => {
    expect(toCampaignInput(purpose, { scopeEnabled: true, countingEditable: false })).not.toHaveProperty('countFromMode')
  })
})

describe('campaignFormSchema', () => {
  const issues = (values: CampaignFormValues) => {
    const result = campaignFormSchema.safeParse(values)
    return result.success ? [] : result.error.issues.map((i) => i.message)
  }

  it('needs a purpose for a purpose campaign', () => {
    expect(issues({ ...valid, countingMode: 'PURPOSE' })).toContain('Choose the purpose this campaign counts')
  })

  it('needs a date when counting from a date', () => {
    expect(issues({ ...valid, countingMode: 'DEPARTMENT', countFromMode: 'DATE' })).toContain('Choose the date to count from')
    expect(issues({ ...valid, countingMode: 'TAGGED', countFromMode: 'DATE' })).toEqual([])
  })
})

describe('campaignToFormValues', () => {
  it('reads the scope back for editing', () => {
    const campaign = {
      title: 'Old', categoryId: '3', purposeId: '7', targetAmount: '1', paybillCode: 'OLD', whatsappGroupId: '',
      countingMode: 'PURPOSE', countFromMode: 'ALL', countFromDate: null, alsoInDepartmentCampaign: true,
      startDate: null, endDate: null, summary: '', story: '', coverImageUrl: '', gallery: [], isPublic: true,
      allowPledges: true, allowChampions: false, reminderPolicy: { frequency: 'monthly', daysBeforeDue: 3, overdueNotices: 1 },
    } as unknown as Campaign
    expect(campaignToFormValues(campaign)).toMatchObject({
      countingMode: 'PURPOSE', countFromMode: 'ALL', countFromDate: '', alsoInDepartmentCampaign: true,
    })
  })
})

describe('CampaignForm scope (switch on)', () => {
  it('offers one purpose, previews both totals, and submits the "keep in both" choice', async () => {
    const onSubmit = vi.fn()
    renderForm(
      <CampaignForm defaultValues={{ ...valid, purposeId: '7' }} submitLabel="Save as draft" onSubmit={onSubmit} />,
      [scope(true), preview(false, '500.00'), preview(true, '2000.00')],
    )
    fireEvent.click(await screen.findByRole('radio', { name: /All LCB giving/ }))
    fireEvent.click(screen.getByRole('radio', { name: /All past giving/ }))
    expect(await screen.findByText(/Starts with/)).toHaveTextContent('1,500')
    expect(await screen.findByTestId('campaign-scope-department-change')).toHaveTextContent(/2,000.*now.*500.*after/)
    fireEvent.click(screen.getByRole('radio', { name: /Also keep this purpose's money in Combined drive/ }))
    await waitFor(() =>
      expect(screen.getByTestId('campaign-scope-department-change')).toHaveTextContent(/2,000.*now.*2,000.*after/),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Save as draft' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      countingMode: 'PURPOSE', purposeId: '7', countFromMode: 'ALL', alsoInDepartmentCampaign: true,
    })
  }, 15_000)

  it('hides the purpose scope and count-from while the switch is off', async () => {
    renderForm(<CampaignForm defaultValues={valid} submitLabel="Save" onSubmit={vi.fn()} />, [scope(false)])
    expect(await screen.findByRole('radio', { name: /All COMBINED giving/ })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /All LCB giving|one purpose/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: /All COMBINED giving/ }))
    expect(screen.queryByRole('radio', { name: /All past giving/ })).not.toBeInTheDocument()
  })
})

describe('SharesMoneyNote', () => {
  it('names the other campaigns and warns against adding totals', () => {
    expect(sharesMoneyText([{ id: '1', title: 'LCB drive' }, { id: '2', title: 'CKC drive' }])).toBe(
      'Shares money with LCB drive and CKC drive. Its total includes the same gifts, so do not add the totals together.',
    )
  })

  it('renders nothing without overlaps', () => {
    const { container } = render(<SharesMoneyNote campaigns={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
