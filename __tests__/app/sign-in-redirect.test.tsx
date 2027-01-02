/**
 * Sign-in pages only ever send people to a page on this site, whatever the
 * `redirect` in the link says.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MockedProvider } from '@apollo/client/testing/react'
import React from 'react'

import { CHECK_AND_LINK_PHONE, REQUEST_OTP } from '@/lib/graphql/auth-mutations'
import { resolvePostLoginRedirect, safeRedirectPath } from '@/lib/auth/post-login-redirect'
import LoginPage from '@/app/(auth)/login/page'
import VerifyOtpPage from '@/app/(auth)/verify-otp/page'
import LinkPhonePage from '@/app/(auth)/link-phone/page'

const { push, replace, auth, params } = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  auth: { isAuthenticated: false, isLoading: false, login: vi.fn(), completeAuth: vi.fn() },
  params: { current: new URLSearchParams() },
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace }),
  useSearchParams: () => params.current,
}))
vi.mock('@/lib/auth/auth-context', () => ({ useAuth: () => auth }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const UNSAFE = [
  'https://other.example',
  '//other.example',
  '/\\other.example',
  '\\\\other.example',
  '/\t/other.example',
  '/\n/other.example',
  '\t//other.example',
  ' //other.example',
  '/.//other.example',
  '/x/..//other.example',
  '/%2e//other.example',
  'javascript:void(0)',
  'other.example',
]
const SAFE = '/admin/reports?tab=x&day=2026-12-31#top'

const show = (Page: React.ComponentType, mocks: React.ComponentProps<typeof MockedProvider>['mocks'] = []) =>
  render(
    <MockedProvider mocks={mocks}>
      <Page />
    </MockedProvider>
  )

beforeEach(() => {
  vi.clearAllMocks()
  auth.isAuthenticated = false
  sessionStorage.clear()
  localStorage.clear()
})
afterEach(() => vi.unstubAllGlobals())

describe('the shared check', () => {
  it.each(UNSAFE)('refuses %j', async (value) => {
    expect(safeRedirectPath(value)).toBeNull()
    await expect(resolvePostLoginRedirect(value)).resolves.toBe('/dashboard')
  })

  it.each([SAFE, '/', '/campaigns/a%20b', '/give?next=https://other.example', '/loginhelp'])('keeps %j', (value) => {
    expect(safeRedirectPath(value)).toBe(value)
  })

  it('refuses the sign-in pages however they are written', () => {
    expect(safeRedirectPath('/x/../login')).toBeNull()
    expect(safeRedirectPath('/./post-login?redirect=/')).toBeNull()
  })
})

describe.each([
  ['an address on another site', 'https://other.example/login', null],
  ['another site hidden behind a tab', '/\t/other.example', null],
  ['a page on this site', SAFE, SAFE],
])('a link with %s', (_name, redirect, kept) => {
  const landing = kept ?? '/dashboard'
  const carried = kept ? `redirect=${encodeURIComponent(kept)}` : null

  it('login: a signed-in visitor', async () => {
    params.current = new URLSearchParams({ redirect })
    auth.isAuthenticated = true
    show(LoginPage)
    await waitFor(() => expect(replace).toHaveBeenCalledWith(landing))
  })

  it('login: what is passed on to the code page', async () => {
    params.current = new URLSearchParams({ redirect })
    show(LoginPage, [
      {
        request: { query: REQUEST_OTP, variables: { phoneNumber: '254712345678', email: undefined, channel: 'sms' } },
        result: { data: { requestOtp: { success: true, message: 'Sent', expiresInMinutes: 5, otpCode: null } } },
      },
    ])
    const input = screen.getByLabelText('Phone Number')
    fireEvent.change(input, { target: { value: '712345678' } })
    fireEvent.submit(input.closest('form')!)
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith(`/verify-otp?phone=254712345678${carried ? `&${carried}` : ''}`)
    )
  })

  const enterCode = () => fireEvent.change(screen.getAllByRole('textbox')[0], { target: { value: '123456' } })

  it('code page: after signing in', async () => {
    params.current = new URLSearchParams({ phone: '254712345678', redirect })
    auth.login.mockResolvedValue({ success: true, message: '' })
    show(VerifyOtpPage)
    enterCode()
    await waitFor(() => expect(push).toHaveBeenCalledWith(landing))
  })

  it('code page: what is passed on to phone linking', async () => {
    params.current = new URLSearchParams({ email: 'a@example.com', redirect })
    auth.login.mockResolvedValue({ success: true, message: '', needsPhoneLinking: true, linkingToken: 't' })
    show(VerifyOtpPage)
    enterCode()
    await waitFor(() => expect(push).toHaveBeenCalledWith(carried ? `/link-phone?${carried}` : '/link-phone'))
  })

  it('phone linking: after linking', async () => {
    params.current = new URLSearchParams({ redirect })
    sessionStorage.setItem('linking_token', 't')
    const reply = (otpCode: string | undefined, fields: object) => ({
      request: {
        query: CHECK_AND_LINK_PHONE,
        variables: { phoneNumber: '254712345678', linkingToken: 't', ...(otpCode ? { otpCode } : {}) },
      },
      result: {
        data: {
          checkAndLinkPhone: {
            success: false, message: '', accessToken: null, refreshToken: null, userId: null, memberId: null,
            phoneNumber: null, email: null, fullName: null, isNewMember: null, needsRegistration: null,
            registrationToken: null, needsPhoneCode: null, otpCode: null, ...fields,
          },
        },
      },
    })
    show(LinkPhonePage, [
      reply(undefined, { needsPhoneCode: true }),
      reply('123456', {
        success: true, accessToken: 'a', refreshToken: 'r', userId: 1, memberId: 1,
        phoneNumber: '254712345678', email: 'a@example.com', fullName: 'Test Member',
      }),
    ])
    fireEvent.change(screen.getByLabelText('Phone Number'), { target: { value: '712345678' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send Code' }))
    fireEvent.change(await screen.findByLabelText('Code from SMS'), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: /Verify & Link Phone/ }))
    await waitFor(() => expect(auth.completeAuth).toHaveBeenCalled())
    await waitFor(() => expect(push).toHaveBeenCalledWith(landing))
  })
})
