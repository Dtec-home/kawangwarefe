import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import React from 'react'

import { CHECK_AND_LINK_PHONE } from '@/lib/graphql/auth-mutations'
import LinkPhonePage from '@/app/(auth)/link-phone/page'

// ── mocks ──────────────────────────────────────────────────────────────────
const completeAuthMock = vi.fn()
vi.mock('@/lib/auth/auth-context', () => ({
  useAuth: () => ({
    completeAuth: completeAuthMock,
  }),
}))

const pushMock = vi.fn()
const replaceMock = vi.fn()
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    replace: replaceMock,
  }),
  useSearchParams: () => ({
    get: (param: string) => (param === 'redirect' ? '/custom-redirect' : null),
  }),
}))

const toastSuccess = vi.fn()
const toastError = vi.fn()
vi.mock('sonner', () => ({
  toast: {
    success: (m: string) => toastSuccess(m),
    error: (m: string) => toastError(m),
  },
}))

// Mock sessionStorage
const sessionStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString()
    },
    removeItem: (key: string) => {
      delete store[key]
    },
    clear: () => {
      store = {}
    },
  }
})()

Object.defineProperty(window, 'sessionStorage', {
  value: sessionStorageMock,
})

type LinkVariables = { phoneNumber: string; linkingToken: string; otpCode?: string }

const answer = (variables: LinkVariables, fields: Record<string, unknown>) => ({
  request: { query: CHECK_AND_LINK_PHONE, variables },
  result: {
    data: {
      checkAndLinkPhone: {
        success: false,
        message: '',
        accessToken: null,
        refreshToken: null,
        userId: null,
        memberId: null,
        phoneNumber: null,
        email: null,
        fullName: null,
        isNewMember: null,
        needsRegistration: null,
        registrationToken: null,
        needsPhoneCode: null,
        otpCode: null,
        ...fields,
      },
    },
  },
})

const codeSent = (phoneNumber: string) =>
  answer({ phoneNumber, linkingToken: 'valid-linking-token' }, { message: 'We sent a code', needsPhoneCode: true })

const askForCode = async (digits: string) => {
  fireEvent.change(screen.getByLabelText('Phone Number'), { target: { value: digits } })
  fireEvent.click(screen.getByRole('button', { name: 'Send Code' }))
  await screen.findByLabelText('Code from SMS')
}

const enterCode = (code: string) => {
  fireEvent.change(screen.getByLabelText('Code from SMS'), { target: { value: code } })
  fireEvent.click(screen.getByRole('button', { name: /Verify & Link Phone/i }))
}

describe('LinkPhonePage', () => {
  beforeEach(() => {
    sessionStorageMock.clear()
    pushMock.mockClear()
    replaceMock.mockClear()
    toastSuccess.mockClear()
    toastError.mockClear()
    completeAuthMock.mockClear()
  })

  it('redirects to /login if linking_token is missing', () => {
    render(
      <MockedProvider mocks={[]} addTypename={false}>
        <LinkPhonePage />
      </MockedProvider>
    )

    expect(pushMock).toHaveBeenCalledWith('/login')
    expect(toastError).toHaveBeenCalledWith('Session expired or invalid. Please log in again.')
  })

  it('renders the form when linking token is present', () => {
    sessionStorageMock.setItem('linking_token', 'valid-linking-token')
    sessionStorageMock.setItem('gated_email', 'test@example.com')

    render(
      <MockedProvider mocks={[]} addTypename={false}>
        <LinkPhonePage />
      </MockedProvider>
    )

    expect(screen.getByText(/Link Phone Number/i)).toBeInTheDocument()
    expect(screen.getByText(/test@example.com/i)).toBeInTheDocument()
    expect(screen.getByLabelText('Phone Number')).toBeInTheDocument()
  })

  it('submits the phone linking successfully and establishes auth context session', async () => {
    sessionStorageMock.setItem('linking_token', 'valid-linking-token')
    sessionStorageMock.setItem('gated_email', 'test@example.com')

    const linkMock = {
      request: {
        query: CHECK_AND_LINK_PHONE,
        variables: {
          phoneNumber: '254712345678',
          linkingToken: 'valid-linking-token',
          otpCode: '123456',
        },
      },
      result: {
        data: {
          checkAndLinkPhone: {
            success: true,
            message: 'Linked successfully',
            accessToken: 'mock-access-token',
            refreshToken: 'mock-refresh-token',
            userId: 42,
            memberId: 101,
            phoneNumber: '254712345678',
            email: 'test@example.com',
            fullName: 'Jane Doe',
            isNewMember: false,
            needsRegistration: false,
            registrationToken: null,
            needsPhoneCode: null,
            otpCode: null,
          },
        },
      },
    }

    render(
      <MockedProvider mocks={[codeSent('254712345678'), linkMock]} addTypename={false}>
        <LinkPhonePage />
      </MockedProvider>
    )

    await askForCode('712345678')
    expect(completeAuthMock).not.toHaveBeenCalled()
    enterCode('123456')

    await waitFor(() => {
      expect(completeAuthMock).toHaveBeenCalledWith({
        accessToken: 'mock-access-token',
        refreshToken: 'mock-refresh-token',
        userId: 42,
        memberId: 101,
        phoneNumber: '254712345678',
        email: 'test@example.com',
        fullName: 'Jane Doe',
      })
    })

    expect(pushMock).toHaveBeenCalledWith('/custom-redirect')
    expect(toastSuccess).toHaveBeenCalledWith('Account successfully linked!')
    expect(sessionStorageMock.getItem('linking_token')).toBeNull()
  })

  it('redirects to /register if the linked phone requires registration', async () => {
    sessionStorageMock.setItem('linking_token', 'valid-linking-token')
    sessionStorageMock.setItem('gated_email', 'new@example.com')

    const linkMock = {
      request: {
        query: CHECK_AND_LINK_PHONE,
        variables: {
          phoneNumber: '254799999999',
          linkingToken: 'valid-linking-token',
          otpCode: '123456',
        },
      },
      result: {
        data: {
          checkAndLinkPhone: {
            success: true,
            message: 'Phone verified. Registration required.',
            accessToken: null,
            refreshToken: null,
            userId: null,
            memberId: null,
            phoneNumber: null,
            email: null,
            fullName: null,
            isNewMember: true,
            needsRegistration: true,
            registrationToken: 'valid-registration-token',
            needsPhoneCode: null,
            otpCode: null,
          },
        },
      },
    }

    render(
      <MockedProvider mocks={[codeSent('254799999999'), linkMock]} addTypename={false}>
        <LinkPhonePage />
      </MockedProvider>
    )

    await askForCode('799999999')
    enterCode('123456')

    await waitFor(() => {
      expect(sessionStorageMock.getItem('registration_token')).toBe('valid-registration-token')
    })

    expect(pushMock).toHaveBeenCalledWith('/register')
    expect(toastSuccess).toHaveBeenCalledWith('Phone verified. Please complete your registration details.')
  })

  const renderWith = (mocks: ReturnType<typeof answer>[]) => {
    sessionStorageMock.setItem('linking_token', 'valid-linking-token')
    sessionStorageMock.setItem('gated_email', 'test@example.com')
    render(
      <MockedProvider mocks={mocks}>
        <LinkPhonePage />
      </MockedProvider>
    )
  }

  it('keeps the person on the code step when the code is wrong', async () => {
    renderWith([
      codeSent('254712345678'),
      answer(
        { phoneNumber: '254712345678', linkingToken: 'valid-linking-token', otpCode: '000000' },
        { message: 'Invalid OTP code. 2 attempt(s) remaining.', needsPhoneCode: true }
      ),
    ])
    await askForCode('712345678')
    enterCode('000000')

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Invalid OTP code. 2 attempt(s) remaining.'))
    expect(screen.getByLabelText('Code from SMS')).toHaveValue('')
    expect(completeAuthMock).not.toHaveBeenCalled()
    expect(sessionStorageMock.getItem('linking_token')).toBe('valid-linking-token')
  })

  it('stays on the phone step and says why when no code could be sent', async () => {
    renderWith([
      answer(
        { phoneNumber: '254712345678', linkingToken: 'valid-linking-token' },
        { message: 'Too many OTP requests. Please try again later.' }
      ),
    ])
    fireEvent.change(screen.getByLabelText('Phone Number'), { target: { value: '712345678' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send Code' }))

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Too many OTP requests. Please try again later.'))
    expect(screen.queryByLabelText('Code from SMS')).toBeNull()
  })

  it('lets the person change the number, and holds back a new code for a minute', async () => {
    renderWith([codeSent('254712345678')])
    await askForCode('712345678')

    expect(screen.getByText('+254 712 345 678')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Send a new code in/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Verify & Link Phone/i })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Change it' }))
    expect(screen.getByLabelText('Phone Number')).toHaveValue('712345678')
  })
})
