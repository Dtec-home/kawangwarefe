/**
 * Cash statement settings: LCB purpose card (REPORTS_STATEMENT_WHATSAPP S2).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

const { mockSetLcb, toastMock, state } = vi.hoisted(() => ({
  mockSetLcb: vi.fn(),
  toastMock: { success: vi.fn(), error: vi.fn() },
  state: { result: { data: undefined as unknown, loading: false, error: undefined as unknown } },
}))

vi.mock('@apollo/client/react', () => ({
  useQuery: () => state.result,
  useMutation: () => [mockSetLcb, { loading: false }],
}))
vi.mock('sonner', () => ({ toast: toastMock }))
// A native <select> stand-in (the global mock in setupTests cannot be changed by a user).
vi.mock('@/components/ui/select', async () => {
  const React = await import('react')
  type Props = { children?: React.ReactNode; value?: string; disabled?: boolean; onValueChange?: (v: string) => void }
  return {
    Select: ({ children, value, onValueChange, disabled }: Props) =>
      React.createElement('select', {
        'aria-label': 'Local Church Budget purpose', value, disabled,
        onChange: (e: React.ChangeEvent<HTMLSelectElement>) => onValueChange?.(e.target.value),
      }, children),
    SelectTrigger: () => null,
    SelectValue: () => null,
    SelectContent: ({ children }: Props) => React.createElement(React.Fragment, null, children),
    SelectItem: ({ value, children }: Props) => React.createElement('option', { value }, children),
  }
})

import { LcbPurposeCard, NO_LCB } from '@/components/treasury/statement-settings'

const PURPOSES = [
  { id: '7', name: 'LCB', departmentName: 'Combined' },
  { id: '8', name: 'CKC', departmentName: 'Combined' },
]

function settings(lcbId: string | null) {
  return {
    data: {
      cashStatementSettings: {
        lcbPurpose: PURPOSES.find((p) => p.id === lcbId) ?? null,
        purposes: PURPOSES,
      },
    },
    loading: false,
    error: undefined,
  }
}

const picker = () => screen.getByRole('combobox', { name: 'Local Church Budget purpose' }) as HTMLSelectElement

function choose(option: string) {
  const value = screen.getByRole('option', { name: option }).getAttribute('value')
  fireEvent.change(picker(), { target: { value } })
}

describe('LcbPurposeCard', () => {
  beforeEach(() => {
    mockSetLcb.mockReset()
    toastMock.success.mockReset()
    toastMock.error.mockReset()
    state.result = settings(null)
  })

  it('shows "No Local Church Budget block" when nothing is set and saving is disabled until a change', () => {
    render(<LcbPurposeCard canEdit />)
    expect(picker().value).toBe(NO_LCB)
    expect(screen.getByRole('button', { name: 'Save Local Church Budget purpose' })).toBeDisabled()
  })

  it('saves the chosen purpose', async () => {
    mockSetLcb.mockResolvedValue({ data: { setStatementLcbPurpose: { success: true, message: 'Cash statement settings saved.', settings: null } } })
    render(<LcbPurposeCard canEdit />)
    choose('Combined – LCB')
    fireEvent.click(screen.getByRole('button', { name: 'Save Local Church Budget purpose' }))
    await waitFor(() => expect(mockSetLcb).toHaveBeenCalledWith({ variables: { purposeId: '7' } }))
    expect(toastMock.success).toHaveBeenCalledWith('Cash statement settings saved.')
  })

  it('clears the purpose with null', async () => {
    state.result = settings('7')
    mockSetLcb.mockResolvedValue({ data: { setStatementLcbPurpose: { success: true, message: 'ok', settings: null } } })
    render(<LcbPurposeCard canEdit />)
    expect(picker().value).toBe('7')
    choose('No Local Church Budget block')
    fireEvent.click(screen.getByRole('button', { name: 'Save Local Church Budget purpose' }))
    await waitFor(() => expect(mockSetLcb).toHaveBeenCalledWith({ variables: { purposeId: null } }))
    expect(NO_LCB).toBe('none')
  })

  it('shows the refusal message', async () => {
    mockSetLcb.mockResolvedValue({ data: { setStatementLcbPurpose: { success: false, message: 'Only the treasurer or an admin can change the cash statement settings.', settings: null } } })
    render(<LcbPurposeCard canEdit />)
    choose('Combined – CKC')
    fireEvent.click(screen.getByRole('button', { name: 'Save Local Church Budget purpose' }))
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('Only the treasurer or an admin can change the cash statement settings.'))
  })

  it('is read-only for staff who cannot change it', () => {
    render(<LcbPurposeCard canEdit={false} />)
    expect(picker()).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Save Local Church Budget purpose' })).not.toBeInTheDocument()
    expect(screen.getByText('Only the treasurer or an admin can change this.')).toBeInTheDocument()
  })
})
