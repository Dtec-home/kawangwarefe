/* eslint-disable @typescript-eslint/no-explicit-any -- test doubles for Next.js modules */
import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import React from 'react'

vi.mock('next/link', () => ({ default: ({ href, children, ...props }: any) => React.createElement('a', { href, ...props }, children) }))
vi.mock('@/components/landing/navigation', () => ({ Navigation: () => React.createElement('nav') }))

import PrivacyPolicyPage, { metadata } from '@/app/(public)/privacy/page'

describe('PrivacyPolicyPage', () => {
  it('opens with a "Privacy Policy" heading, the label Google Play asks for', () => {
    render(<PrivacyPolicyPage />)
    const headings = screen.getAllByRole('heading')
    expect(headings[0]).toHaveTextContent(/^Privacy Policy$/)
    expect(headings[0].tagName).toBe('H1')
    expect(metadata.title).toBe('Privacy Policy')
  })

  it('shows when it was last updated', () => {
    render(<PrivacyPolicyPage />)
    expect(screen.getByText(/Last updated:/)).toBeInTheDocument()
  })

  it.each([
    'Information we collect',
    'How we use your information',
    'Who we share it with',
    'How we protect it',
    'How long we keep it',
    'Children',
    'Your rights',
    'Delete your account and data',
    'Contact us',
  ])('has the "%s" section', (name) => {
    render(<PrivacyPolicyPage />)
    expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument()
  })

  it('gives an account deletion section that Play can link to, with a contact email', () => {
    const { container } = render(<PrivacyPolicyPage />)
    const section = container.querySelector('#delete-account') as HTMLElement
    expect(section).not.toBeNull()
    const link = within(section).getByRole('link', { name: 'admin@sdakawangware.org' })
    expect(link).toHaveAttribute('href', 'mailto:admin@sdakawangware.org')
  })

  it('says data is not sold', () => {
    render(<PrivacyPolicyPage />)
    expect(screen.getByText(/do not sell your information/i)).toBeInTheDocument()
  })
})
