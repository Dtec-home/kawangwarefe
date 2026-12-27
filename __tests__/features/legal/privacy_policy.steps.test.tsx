/* eslint-disable @typescript-eslint/no-explicit-any -- test doubles for Next.js modules */
/**
 * Web binding for `legal/privacy_policy.feature`: renders the real privacy
 * page and the real root layout footer.
 */
import { defineFeature, loadFeature } from 'jest-cucumber'
import { render, screen, within } from '@testing-library/react'
import { vi } from 'vitest'
import React from 'react'

vi.mock('next/link', () => ({ default: ({ href, children, ...props }: any) => React.createElement('a', { href, ...props }, children) }))
vi.mock('@/components/landing/navigation', () => ({ Navigation: () => React.createElement('nav') }))
vi.mock('next/font/google', () => ({
  Plus_Jakarta_Sans: () => ({ variable: 'font-jakarta' }),
  Geist_Mono: () => ({ variable: 'font-mono' }),
}))
vi.mock('@vercel/analytics/next', () => ({ Analytics: () => null }))
vi.mock('@/lib/graphql/apollo-client', () => ({ ApolloWrapper: ({ children }: any) => children }))
vi.mock('@/lib/auth/auth-context', () => ({ AuthProvider: ({ children }: any) => children }))
vi.mock('@/lib/theme/theme-provider', () => ({ ThemeProvider: ({ children }: any) => children }))
vi.mock('@/components/seo/structured-data', () => ({ StructuredData: () => null }))
vi.mock('@/components/pwa/update-prompt', () => ({ UpdatePrompt: () => null }))
vi.mock('@/components/ui/sonner', () => ({ Toaster: () => null }))

import PrivacyPolicyPage from '@/app/(public)/privacy/page'
import RootLayout from '@/app/layout'

const feature = loadFeature('./privacy_policy.feature', { loadRelativePath: true })

defineFeature(feature, (test) => {
  test('The page is clearly labelled', ({ when, then }) => {
    when('a visitor opens the privacy policy page', () => { render(<PrivacyPolicyPage />) })
    then(/^the first heading reads "(.*)"$/, (text: string) => {
      expect(screen.getAllByRole('heading')[0]).toHaveTextContent(new RegExp(`^${text}$`))
    })
  })

  test('A member can find how to delete their account', ({ when, then, and }) => {
    let section: HTMLElement
    when('a visitor opens the privacy policy page', () => { render(<PrivacyPolicyPage />) })
    then(/^there is a section "(.*)"$/, (name: string) => {
      section = screen.getByRole('heading', { level: 2, name }).closest('section') as HTMLElement
      expect(section).toHaveAttribute('id', 'delete-account')
    })
    and(/^it gives the email "(.*)"$/, (email: string) => {
      expect(within(section).getByRole('link', { name: email })).toHaveAttribute('href', `mailto:${email}`)
    })
  })

  test('The site footer links to the policy', ({ when, then }) => {
    when('a visitor opens any page', () => {
      // The root layout renders <html>; render its body content into the document.
      const tree = RootLayout({ children: <p>page</p> }) as React.ReactElement<any>
      const body = React.Children.toArray(tree.props.children).find((c: any) => c.type === 'body') as React.ReactElement<any>
      render(<>{body.props.children}</>)
    })
    then(/^the footer has a "(.*)" link to "(.*)"$/, (name: string, href: string) => {
      const footer = screen.getByRole('contentinfo')
      expect(within(footer).getByRole('link', { name })).toHaveAttribute('href', href)
    })
  })
})
