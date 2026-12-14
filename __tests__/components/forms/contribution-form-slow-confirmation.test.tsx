/**
 * ContributionForm — slow M-Pesa confirmation (UI_REVAMP hotfix lane H, US-E8).
 *
 * Before: after 60 s of "pending" the form went back to the empty input step,
 * while the STK prompt could still be in flight, inviting a second payment.
 * Now: it shows "Still confirming. Please don't pay again.", keeps checking
 * every 10 s, and moves to success when M-Pesa confirms.
 *
 * Only setInterval is faked, so Apollo's MockLink (setTimeout) still resolves.
 */

import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MockedProvider, type MockedResponse } from '@apollo/client/testing/react'
import type React from 'react'
import {
  ContributionForm,
  FAST_POLL_ATTEMPTS,
  FAST_POLL_MS,
  SLOW_POLL_MS,
} from '@/components/forms/contribution-form'
import { GET_GIVING_CATEGORIES } from '@/lib/graphql/queries'
import { GET_PAYMENT_STATUS } from '@/lib/graphql/payment-status-query'
import { INITIATE_MULTI_CONTRIBUTION } from '@/lib/graphql/multi-contribution-mutations'

vi.mock('@/lib/auth/auth-context', () => ({ useAuth: () => ({ user: null }) }))
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams({ categoryId: 'cat-X', amount: '500' }),
}))
type Props = { children?: React.ReactNode; onClick?: () => void; type?: 'button' | 'submit'; disabled?: boolean }

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, type, disabled }: Props) => (
    <button onClick={onClick} type={type} disabled={disabled}>{children}</button>
  ),
}))
vi.mock('@/components/ui/card', () => {
  const Div = ({ children }: Props) => <div>{children}</div>
  return { Card: Div, CardContent: Div, CardHeader: Div, CardTitle: Div, CardDescription: Div }
})
vi.mock('@/components/forms/phone-input', () => ({
  PhoneInput: ({ register }: { register?: (name: string) => Record<string, unknown> }) => (
    <input type="tel" placeholder="798765432" {...(register ? register('phoneNumber') : {})} />
  ),
}))
vi.mock('@/components/forms/multi-category-selector', () => ({
  MultiCategorySelector: () => <div data-testid="multi-category-selector" />,
}))
vi.mock('@/components/forms/contribution-summary', () => ({
  ContributionSummary: ({ onConfirm }: { onConfirm: () => void }) => <button onClick={onConfirm}>Confirm</button>,
}))

let paymentStatus = 'pending'

const mocks: MockedResponse[] = [
  { request: { query: GET_GIVING_CATEGORIES }, result: { data: { contributionCategories: [] } } },
  {
    request: { query: GET_PAYMENT_STATUS, variables: { checkoutRequestId: 'ckrq-1' } },
    maxUsageCount: Number.POSITIVE_INFINITY,
    result: () => ({ data: { paymentStatus } }),
  },
  {
    // Any variables: this test is about what happens after the prompt.
    request: { query: INITIATE_MULTI_CONTRIBUTION, variables: () => true },
    result: {
      data: {
        initiateMultiCategoryContribution: {
          success: true,
          message: 'OK',
          totalAmount: '500.00',
          contributionGroupId: 'grp-1',
          contributions: [],
          checkoutRequestId: 'ckrq-1',
          transactionId: 'txn-1',
        },
      },
    },
  },
]

async function reachWaitingStep() {
  render(
    <MockedProvider mocks={mocks}>
      <ContributionForm />
    </MockedProvider>,
  )
  fireEvent.change(screen.getByPlaceholderText('798765432'), { target: { value: '798765432' } })
  fireEvent.click(screen.getByRole('button', { name: /review contribution/i }))
  fireEvent.click(await screen.findByRole('button', { name: /confirm/i }))
  await screen.findByText(/waiting for m-pesa/i)
}

async function advance(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

describe('ContributionForm — slow confirmation never invites a second payment', () => {
  beforeEach(() => {
    paymentStatus = 'pending'
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows "Still confirming" after 60 s instead of the empty form', async () => {
    await reachWaitingStep()

    await advance(FAST_POLL_MS * FAST_POLL_ATTEMPTS)

    expect(await screen.findByText(/still confirming\. please don.t pay again\./i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /review contribution/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /check again/i })).toBeInTheDocument()
  })

  it('moves to success when M-Pesa confirms during the slow checks', async () => {
    await reachWaitingStep()
    await advance(FAST_POLL_MS * FAST_POLL_ATTEMPTS)
    await screen.findByText(/still confirming/i)

    paymentStatus = 'completed'
    await advance(SLOW_POLL_MS)

    await waitFor(() => expect(screen.getByText(/payment completed successfully/i)).toBeInTheDocument())
  })

  it('"Check again" asks M-Pesa at once', async () => {
    await reachWaitingStep()
    await advance(FAST_POLL_MS * FAST_POLL_ATTEMPTS)
    await screen.findByText(/still confirming/i)

    paymentStatus = 'completed'
    fireEvent.click(screen.getByRole('button', { name: /check again/i }))

    await waitFor(() => expect(screen.getByText(/payment completed successfully/i)).toBeInTheDocument())
  })

  it('a failed payment still returns to the form', async () => {
    await reachWaitingStep()
    paymentStatus = 'failed'
    await advance(FAST_POLL_MS)

    expect(await screen.findByRole('button', { name: /review contribution/i })).toBeInTheDocument()
  })
})
