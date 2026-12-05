/** ADR-0023: WhatsApp posting is switched on the WhatsApp posts tab, not in the campaign form. */
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import { GET_CAMPAIGN_SCOPE_ENABLED } from '@/lib/graphql/fundraising/campaign-scope'

vi.mock('@/components/whatsapp/whatsapp-group-picker', () => import('../../whatsapp/picker-stub'))
vi.mock('@/components/campaigns/admin/form/use-campaign-departments', () => ({
  useCampaignDepartments: () => ({ departments: [{ id: '3', name: 'Land Purchase', code: 'LAND' }] }),
  useDepartmentPurposes: () => [],
}))

import { CampaignForm } from '@/components/campaigns/admin/form/campaign-form'
import { EMPTY_CAMPAIGN_FORM, type CampaignFormValues } from '@/components/campaigns/admin/form/campaign-form-schema'

const valid: CampaignFormValues = {
  ...EMPTY_CAMPAIGN_FORM, title: 'Shamba', categoryId: '3', targetAmount: '1000000', paybillCode: 'SHAMBA',
}

describe('CampaignForm and WhatsApp posting', () => {
  it('has no WhatsApp posting switches and sends none', async () => {
    const onSubmit = vi.fn()
    const scopeOff = { request: { query: GET_CAMPAIGN_SCOPE_ENABLED }, result: { data: { campaignScopeEnabled: false } } }
    render(
      <MockedProvider mocks={[scopeOff, scopeOff]}>
        <CampaignForm defaultValues={valid} submitLabel="Save" onSubmit={onSubmit} />
      </MockedProvider>,
    )
    expect(screen.queryByRole('switch', { name: 'Daily total to the WhatsApp group' })).toBeNull()
    expect(screen.queryByRole('switch', { name: 'Post the daily total on days with no gifts' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalled())
    const values = onSubmit.mock.calls[0][0]
    expect(values).not.toHaveProperty('dailyTotalEnabled')
    expect(values).not.toHaveProperty('dailyTotalPostWhenZero')
  }, 15_000) // getByRole over the whole form is slow under load
})
