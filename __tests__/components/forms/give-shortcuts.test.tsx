import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'

import { QuickAmounts, lastPaymentLines } from '@/components/forms/give-shortcuts'

const row = (over: Record<string, unknown>) => ({
  id: '1', amount: '1000.00', status: 'completed', isCompleted: true, contributionGroupId: null,
  purposeId: null, purposeName: null, forChild: false, category: { id: '7', name: 'Tithe' }, ...over,
})

describe('lastPaymentLines (S7, Give again)', () => {
  it('takes every line of the newest completed payment, skipping unpaid ones', () => {
    const lines = lastPaymentLines([
      row({ id: '9', isCompleted: false, status: 'pending', category: { id: '1', name: 'Welfare' } }),
      row({ id: '8', contributionGroupId: 'g2', amount: '500.00' }),
      row({ id: '7', contributionGroupId: 'g2', amount: '300.00', category: { id: '3', name: 'Building' },
            purposeId: '12', purposeName: 'Roof' }),
      row({ id: '6', contributionGroupId: 'g1', amount: '50.00' }),
    ])
    expect(lines).toEqual([
      { categoryId: '7', purposeId: '', amount: '500', memberIdentifier: '', label: 'Tithe' },
      { categoryId: '3', purposeId: '12', amount: '300', memberIdentifier: '', label: 'Building – Roof' },
    ])
  })

  it('a single gift without a payment group is given again on its own', () => {
    expect(lastPaymentLines([row({}), row({ id: '2', amount: '20' })])).toHaveLength(1)
  })

  it('no completed gift, no Give again', () => {
    expect(lastPaymentLines([row({ isCompleted: false })])).toEqual([])
  })
})

describe('QuickAmounts', () => {
  it('fills the amount with one tap and shows which is chosen', () => {
    const onPick = vi.fn()
    render(<QuickAmounts value="500" onPick={onPick} />)
    expect(screen.getByRole('button', { name: '500' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: '1,000' }))
    expect(onPick).toHaveBeenCalledWith('1000')
  })
})
