/** S5: <WhatsAppGroupPicker> — pick a group of the linked WhatsApp number. */
import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MockedProvider, type MockedResponse } from '@apollo/client/testing/react'
import React, { useState } from 'react'

import { NOT_IN_LIST_WARNING, WhatsAppGroupPicker } from '@/components/whatsapp/whatsapp-group-picker'
import { GET_WHATSAPP_GROUPS } from '@/lib/graphql/whatsapp-posts'

afterEach(cleanup)

const GROUPS = [
  { __typename: 'WhatsAppGroupType', id: '120363001@g.us', name: 'Church Family' },
  { __typename: 'WhatsAppGroupType', id: '120363002@g.us', name: 'Youth' },
]

const groups = (vars: { refresh: boolean; departmentId: string | null }, list = GROUPS): MockedResponse => ({
  request: { query: GET_WHATSAPP_GROUPS, variables: vars },
  result: { data: { whatsappGroups: list } },
})

function Harness({ initial = '', onChange = vi.fn(), departmentId = null as string | null }) {
  const [value, setValue] = useState(initial)
  return (
    <WhatsAppGroupPicker
      label="Group"
      value={value}
      departmentId={departmentId}
      onChange={(id) => {
        setValue(id)
        onChange(id)
      }}
    />
  )
}

function renderPicker(mocks: MockedResponse[], props: Partial<React.ComponentProps<typeof Harness>> = {}) {
  return render(
    <MockedProvider mocks={mocks}>
      <Harness {...props} />
    </MockedProvider>,
  )
}

describe('WhatsAppGroupPicker', () => {
  it('lists the groups and reports the picked id', async () => {
    const onChange = vi.fn()
    renderPicker([groups({ refresh: false, departmentId: null })], { onChange })
    await screen.findByRole('option', { name: 'Youth' })
    fireEvent.change(screen.getByLabelText('Group'), { target: { value: '120363002@g.us' } })
    expect(onChange).toHaveBeenCalledWith('120363002@g.us')
    expect(screen.getByText('120363002@g.us')).toBeInTheDocument()
  })

  it('filters by name', async () => {
    renderPicker([groups({ refresh: false, departmentId: null })])
    await screen.findByRole('option', { name: 'Youth' })
    fireEvent.change(screen.getByLabelText('Search WhatsApp groups'), { target: { value: 'you' } })
    expect(screen.queryByRole('option', { name: 'Church Family' })).not.toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Youth' })).toBeInTheDocument()
  })

  it('refresh asks WhatsApp again', async () => {
    const fresh = [...GROUPS, { __typename: 'WhatsAppGroupType', id: '120363003@g.us', name: 'Choir' }]
    renderPicker([groups({ refresh: false, departmentId: null }), groups({ refresh: true, departmentId: null }, fresh)])
    await screen.findByRole('option', { name: 'Youth' })
    fireEvent.click(screen.getByRole('button', { name: /Refresh/ }))
    expect(await screen.findByRole('option', { name: 'Choir' })).toBeInTheDocument()
  })

  it('keeps and flags a saved group that is no longer listed', async () => {
    renderPicker([groups({ refresh: false, departmentId: null })], { initial: '999@g.us' })
    expect(await screen.findByText(NOT_IN_LIST_WARNING)).toBeInTheDocument()
    expect(screen.getByLabelText('Group')).toHaveValue('999@g.us')
    expect(screen.getByRole('option', { name: 'Saved group (999@g.us)' })).toBeInTheDocument()
  })

  it('sends the department so a department admin may load the list', async () => {
    renderPicker([groups({ refresh: false, departmentId: '7' })], { departmentId: '7' })
    expect(await screen.findByRole('option', { name: 'Church Family' })).toBeInTheDocument()
  })

  it('shows the gateway error with a retry', async () => {
    renderPicker([
      { request: { query: GET_WHATSAPP_GROUPS, variables: { refresh: false, departmentId: null } }, result: { errors: [{ message: 'The WhatsApp gateway did not answer: down' }] } as never },
      groups({ refresh: true, departmentId: null }),
    ])
    expect(await screen.findByText(/did not answer: down/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Try again/ }))
    await waitFor(() => expect(screen.getByRole('option', { name: 'Youth' })).toBeInTheDocument())
  })
})

describe('WhatsAppGroupPicker requireDepartment', () => {
  it('waits for a department before asking for the groups', async () => {
    render(
      <MockedProvider mocks={[]}>
        <WhatsAppGroupPicker label="Group" value="" onChange={vi.fn()} requireDepartment departmentId={null} />
      </MockedProvider>,
    )
    expect(screen.getByText('Choose the department first to see the WhatsApp groups.')).toBeInTheDocument()
    expect(screen.getByLabelText('Group')).toBeDisabled()
  })
})
