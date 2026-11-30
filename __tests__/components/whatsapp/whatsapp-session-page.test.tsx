/** S5: /admin/settings/whatsapp — link the church WhatsApp number by QR (admins only). */
import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MockedProvider, type MockedResponse } from '@apollo/client/testing/react'
import React, { type ReactNode } from 'react'

const { toast, role } = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
  role: { isAdmin: true, loading: false },
}))
vi.mock('sonner', () => ({ toast }))
vi.mock('@/components/auth/admin-protected-route', () => ({
  AdminProtectedRoute: ({ children }: { children: ReactNode }) => <>{children}</>,
}))
vi.mock('@/components/layouts/admin-layout', () => ({
  AdminLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))
vi.mock('@/lib/hooks/use-user-role', () => ({ useUserRole: () => role }))

import WhatsAppSettingsPage from '@/app/(dashboard)/admin/settings/whatsapp/page'
import { formatPhone } from '@/components/whatsapp/whatsapp-session-screen'
import { GET_WHATSAPP_SESSION, LOGOUT_WHATSAPP, RELINK_WHATSAPP } from '@/lib/graphql/whatsapp-session'

afterEach(() => {
  cleanup()
  toast.success.mockReset()
  toast.error.mockReset()
  role.isAdmin = true
})

const QR = 'data:image/png;base64,iVBORw0KGgo='

const session = (over: Record<string, unknown> = {}) => ({
  __typename: 'WhatsAppSessionType',
  state: 'ready',
  qrDataUrl: null,
  phone: '254700000001',
  pushName: 'SDA Kawangware',
  since: '2026-11-30T05:00:00.000Z',
  gatewayReachable: true,
  ...over,
})

const sessionMock = (value = session(), uses = 10): MockedResponse => ({
  request: { query: GET_WHATSAPP_SESSION },
  result: { data: { whatsappSession: value } },
  maxUsageCount: uses,
})

function renderPage(mocks: MockedResponse[]) {
  return render(
    <MockedProvider mocks={mocks}>
      <WhatsAppSettingsPage />
    </MockedProvider>,
  )
}

describe('WhatsApp settings page', () => {
  it('shows the linked number when connected', async () => {
    renderPage([sessionMock()])
    expect(await screen.findByTestId('whatsapp-session-state')).toHaveTextContent('Connected')
    expect(screen.getByTestId('whatsapp-linked-phone')).toHaveTextContent('+254 700 000 001')
    expect(screen.queryByAltText('WhatsApp QR code')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Log out/ })).toBeInTheDocument()
  })

  it('shows the QR code and the steps while waiting for a scan', async () => {
    renderPage([sessionMock(session({ state: 'qr', qrDataUrl: QR, phone: null, pushName: null }))])
    const img = await screen.findByAltText('WhatsApp QR code')
    expect(img).toHaveAttribute('src', QR)
    expect(screen.getByText(/Linked devices/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Log out/ })).not.toBeInTheDocument()
  })

  it('says when the gateway is not reachable', async () => {
    renderPage([sessionMock(session({ state: 'unreachable', phone: null, gatewayReachable: false }))])
    expect(await screen.findByText(/gateway is not answering/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Relink/ })).not.toBeInTheDocument()
  })

  it('logs out only after confirming', async () => {
    const logout: MockedResponse = {
      request: { query: LOGOUT_WHATSAPP },
      result: { data: { logoutWhatsapp: { __typename: 'MutationResult', success: true, message: 'WhatsApp logged out. Scan the new QR code to link a number.' } } },
    }
    renderPage([sessionMock(), logout])
    fireEvent.click(await screen.findByRole('button', { name: /Log out/ }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Log out the church WhatsApp?')
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(toast.success).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /Log out/ }))
    const dialog = await screen.findByRole('alertdialog')
    fireEvent.click(Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent === 'Log out')!)
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('WhatsApp logged out. Scan the new QR code to link a number.'))
  })

  it('shows the server refusal on relink', async () => {
    const relink: MockedResponse = {
      request: { query: RELINK_WHATSAPP },
      result: { data: { relinkWhatsapp: { __typename: 'MutationResult', success: false, message: 'WhatsApp is already logging out or relinking. Please wait a moment.' } } },
    }
    renderPage([sessionMock(session({ state: 'disconnected', phone: null })), relink])
    fireEvent.click(await screen.findByRole('button', { name: /Relink/ }))
    const dialog = await screen.findByRole('alertdialog')
    fireEvent.click(Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent === 'Relink')!)
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('WhatsApp is already logging out or relinking. Please wait a moment.'))
  })

  it('is for admins only', async () => {
    role.isAdmin = false
    renderPage([])
    expect(await screen.findByText('Only admins link the church WhatsApp')).toBeInTheDocument()
  })

  it('formats Kenyan numbers for display', () => {
    expect(formatPhone('254700000001')).toBe('+254 700 000 001')
    expect(formatPhone('447700900123')).toBe('+447700900123')
    expect(formatPhone(null)).toBeNull()
  })
})
