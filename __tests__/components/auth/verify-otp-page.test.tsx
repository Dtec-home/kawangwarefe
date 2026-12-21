/**
 * VerifyOtpPage Component Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import VerifyOtpPage from '@/app/(auth)/verify-otp/page'

const mockPush = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  useSearchParams: () => ({ get: (k: string) => k === 'phone' ? '254798765432' : null }),
}))

const mockLogin = vi.fn()
vi.mock('@/lib/auth/auth-context', () => ({ useAuth: () => ({ login: mockLogin }) }))

const { mockToastError, mockToastSuccess } = vi.hoisted(() => ({
  mockToastError: vi.fn(),
  mockToastSuccess: vi.fn(),
}))
vi.mock('sonner', () => ({ toast: { error: mockToastError, success: mockToastSuccess } }))

const { mockRequestOtp } = vi.hoisted(() => ({ mockRequestOtp: vi.fn() }))
vi.mock('@apollo/client/react', () => ({ useMutation: () => [mockRequestOtp, { loading: false }] }))

function renderPage() { return render(<VerifyOtpPage />) }

describe('VerifyOtpPage', () => {
  beforeEach(() => { mockPush.mockClear(); mockLogin.mockClear(); mockToastError.mockClear() })

  it('renders Verify Your Identity heading', () => {
    renderPage()
    expect(screen.getByText(/verify your identity/i)).toBeInTheDocument()
  })

  it('renders 6 OTP digit inputs', () => {
    renderPage()
    expect(screen.getAllByRole('textbox').length).toBe(6)
  })

  it('renders the phone number in the description', () => {
    renderPage()
    expect(screen.getByText('+254 798 765 432')).toBeInTheDocument()
  })

  it('renders a submit button', () => {
    renderPage()
    const btn = screen.getByRole('button', { name: /verify|verifying/i })
    expect(btn).toBeInTheDocument()
  })

  it('submit button is disabled when OTP is incomplete', () => {
    renderPage()
    const btn = screen.getByRole('button', { name: /verify|verifying/i }) as HTMLButtonElement
    expect(btn.disabled).toBe(true)
  })

  it('renders Back to Login button', () => {
    renderPage()
    expect(screen.getByRole('button', { name: /back to login/i })).toBeInTheDocument()
  })

  it('offers a new code after a 60 second wait, without leaving the page (S7)', () => {
    vi.useFakeTimers()
    try {
      renderPage()
      const resend = screen.getByRole('button', { name: /send a new code in 1:00|send a new code in 0:60/i })
      expect(resend).toBeDisabled()
      for (let i = 0; i < 60; i++) act(() => { vi.advanceTimersByTime(1000) })
      const ready = screen.getByRole('button', { name: "Didn't get it? Send a new code" })
      expect(ready).toBeEnabled()
      mockRequestOtp.mockResolvedValue({ data: { requestOtp: { success: true } } })
      fireEvent.click(ready)
      expect(mockRequestOtp).toHaveBeenCalledWith({ variables: { phoneNumber: '254798765432', channel: 'sms' } })
      expect(mockPush).not.toHaveBeenCalledWith('/login')
    } finally {
      vi.useRealTimers()
    }
  })

  it('the code the phone fills into the first box is spread over all six and sent (S7, Android autofill)', async () => {
    mockLogin.mockResolvedValue({ success: true, message: 'OK' })
    renderPage()
    const first = screen.getByLabelText('Digit 1 of 6')
    expect(first).toHaveAttribute('autocomplete', 'one-time-code')
    fireEvent.change(first, { target: { value: '482913' } })
    await waitFor(() => expect(mockLogin).toHaveBeenCalledWith('254798765432', null, '482913'))
  })

  it('calls login with phone and OTP when last digit is entered', async () => {
    mockLogin.mockResolvedValue({ success: true, message: 'OK' })
    renderPage()
    const inputs = screen.getAllByRole('textbox')
    for (let i = 0; i < 6; i++) {
      fireEvent.change(inputs[i], { target: { value: String(i + 1) } })
    }
    await waitFor(() => expect(mockLogin).toHaveBeenCalledWith('254798765432', null, '123456'))
  })

  it('navigates to /dashboard on successful login', async () => {
    mockLogin.mockResolvedValue({ success: true, message: 'OK' })
    renderPage()
    const inputs = screen.getAllByRole('textbox')
    for (let i = 0; i < 6; i++) {
      fireEvent.change(inputs[i], { target: { value: String(i + 1) } })
    }
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/dashboard'))
  })

  it('shows error toast on failed login', async () => {
    mockLogin.mockResolvedValue({ success: false, message: 'Invalid OTP' })
    renderPage()
    const inputs = screen.getAllByRole('textbox')
    for (let i = 0; i < 6; i++) {
      fireEvent.change(inputs[i], { target: { value: String(i + 1) } })
    }
    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith('Invalid OTP'))
  })
})
