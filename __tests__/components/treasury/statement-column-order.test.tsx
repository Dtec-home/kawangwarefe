/**
 * Cash statement settings: column order card (REPORTS_STATEMENT_WHATSAPP S4).
 * Dragging is dnd-kit's job; here SortableList is a stub whose "reverse" button
 * reports a new order, so the card's draft, preview and save logic are tested.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'

const { mockSave, toastMock, state } = vi.hoisted(() => ({
  mockSave: vi.fn(),
  toastMock: { success: vi.fn(), error: vi.fn() },
  state: { result: { data: undefined as unknown, loading: false, error: undefined as unknown } },
}))

vi.mock('@apollo/client/react', () => ({
  useQuery: () => state.result,
  useMutation: () => [mockSave, { loading: false }],
}))
vi.mock('sonner', () => ({ toast: toastMock }))
vi.mock('@/components/ui/sortable-list', () => ({
  SortableList: ({ items, onReorder, renderItem, disabled }: {
    items: { id: string }[]
    onReorder: (ids: string[]) => void
    renderItem: (item: { id: string }, index: number, handle: unknown) => ReactNode
    disabled?: boolean
  }) => (
    <div>
      {items.map((item, i) =>
        <div key={item.id}>{renderItem(item, i, { attributes: {}, listeners: undefined, setActivatorNodeRef: () => {}, isDragging: false })}</div>)}
      {!disabled && <button type="button" onClick={() => onReorder(items.map((i) => i.id).reverse())}>reverse</button>}
    </div>
  ),
}))

import { ColumnOrderCard } from '@/components/treasury/statement-settings'

const COLUMNS = [
  { key: 'category:1', label: 'TITHE', isTrust: true, placed: false },
  { key: 'purpose:7', label: 'COMBINED – CKC', isTrust: true, placed: false },
  { key: 'category:4', label: 'COMBINED', isTrust: false, placed: false },
  { key: 'category:5', label: 'WELFARE', isTrust: false, placed: false },
]

function settings(columns = COLUMNS) {
  return { data: { cashStatementSettings: { lcbPurpose: null, purposes: [], columnOrder: columns } }, loading: false, error: undefined }
}

const group = (name: string) => screen.getByRole('region', { name })
const labels = (name: string) => within(group(name)).getAllByTestId('statement-column').map((el) => el.textContent)
const saveButton = () => screen.getByRole('button', { name: 'Save column order' })

describe('ColumnOrderCard', () => {
  beforeEach(() => {
    mockSave.mockReset()
    toastMock.success.mockReset()
    toastMock.error.mockReset()
    state.result = settings()
  })

  it('shows the trust and local groups with running numbers and a header preview', () => {
    render(<ColumnOrderCard canEdit />)
    expect(labels('Trust funds')).toEqual(['1.TITHE', '2.COMBINED – CKC'])
    expect(labels('Local funds')).toEqual(['3.COMBINED', '4.WELFARE'])
    expect(screen.getByLabelText('Header preview')).toHaveTextContent(
      'NAME · RECEIPT No. · RECEIPT TOTAL · TITHE · COMBINED – CKC · COMBINED · WELFARE')
    expect(saveButton()).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Reset to default order' })).not.toBeInTheDocument()
  })

  it('saves trust then local keys after a drag in one group', async () => {
    mockSave.mockResolvedValue({ data: { setStatementColumnOrder: { success: true, message: 'Cash statement settings saved.', settings: null } } })
    render(<ColumnOrderCard canEdit />)
    fireEvent.click(within(group('Local funds')).getByRole('button', { name: 'reverse' }))
    expect(labels('Local funds')).toEqual(['3.WELFARE', '4.COMBINED'])
    expect(screen.getByLabelText('Header preview')).toHaveTextContent('COMBINED – CKC · WELFARE · COMBINED')
    fireEvent.click(saveButton())
    await waitFor(() => expect(mockSave).toHaveBeenCalledWith({
      variables: { keys: ['category:1', 'purpose:7', 'category:5', 'category:4'] },
    }))
    expect(toastMock.success).toHaveBeenCalledWith('Cash statement settings saved.')
  })

  it('discards an unsaved drag', () => {
    render(<ColumnOrderCard canEdit />)
    fireEvent.click(within(group('Trust funds')).getByRole('button', { name: 'reverse' }))
    expect(labels('Trust funds')).toEqual(['1.COMBINED – CKC', '2.TITHE'])
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }))
    expect(labels('Trust funds')).toEqual(['1.TITHE', '2.COMBINED – CKC'])
  })

  it('resets a saved order with an empty list', async () => {
    state.result = settings(COLUMNS.map((c, i) => ({ ...c, placed: i === 0 })))
    mockSave.mockResolvedValue({ data: { setStatementColumnOrder: { success: true, message: 'ok', settings: null } } })
    render(<ColumnOrderCard canEdit />)
    fireEvent.click(screen.getByRole('button', { name: 'Reset to default order' }))
    await waitFor(() => expect(mockSave).toHaveBeenCalledWith({ variables: { keys: [] } }))
  })

  it('shows the refusal message', async () => {
    mockSave.mockResolvedValue({ data: { setStatementColumnOrder: { success: false, message: 'Trust columns must come before local columns.', settings: null } } })
    render(<ColumnOrderCard canEdit />)
    fireEvent.click(within(group('Local funds')).getByRole('button', { name: 'reverse' }))
    fireEvent.click(saveButton())
    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith('Trust columns must come before local columns.'))
  })

  it('is read-only for staff who cannot change it', () => {
    render(<ColumnOrderCard canEdit={false} />)
    expect(screen.queryByRole('button', { name: 'reverse' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Move / })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save column order' })).not.toBeInTheDocument()
    expect(screen.getByText('Only the treasurer or an admin can change this.')).toBeInTheDocument()
  })
})
