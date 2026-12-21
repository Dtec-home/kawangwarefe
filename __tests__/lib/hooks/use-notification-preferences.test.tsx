/**
 * Notification preferences hook + Zod schema tests (Wave 1 / member parity).
 *
 * UI_REVAMP S7: saved on the server with the account; this phone keeps a
 * copy, which is the only store when the server has no preferences yet.
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import React from 'react'
import { MockedProvider, type MockedResponse } from '@apollo/client/testing/react'

import {
  notificationPreferencesSchema,
  defaultNotificationPreferences,
  NOTIFICATION_PREFERENCES_STORAGE_KEY,
} from '@/lib/notifications/notification-preferences-schema'
import {
  useNotificationPreferences,
  MY_NOTIFICATION_PREFERENCES,
  UPDATE_MY_NOTIFICATION_PREFERENCES,
} from '@/lib/hooks/use-notification-preferences'

describe('notificationPreferencesSchema', () => {
  it('given an empty object, when parsed, then defaults every channel to true', () => {
    const parsed = notificationPreferencesSchema.parse({})
    expect(parsed).toEqual({
      announcements: true,
      events: true,
      devotionals: true,
      contributionReminders: true,
    })
  })

  it('given partial stored prefs, when parsed, then known fields persist and missing default to true', () => {
    const parsed = notificationPreferencesSchema.parse({ announcements: false })
    expect(parsed.announcements).toBe(false)
    expect(parsed.events).toBe(true)
  })

  it('given a non-boolean value, when parsed, then it throws (schema rejects junk)', () => {
    expect(() =>
      notificationPreferencesSchema.parse({ events: 'yes' })
    ).toThrow()
  })
})

const ALL_ON = { announcements: true, events: true, devotionals: true, contributionReminders: true }

function wrapper(mocks: MockedResponse[]) {
  function Wrapper({ children }: { children: React.ReactNode }) {
    return <MockedProvider mocks={mocks}>{children}</MockedProvider>
  }
  return Wrapper
}

const serverHas = (value: typeof ALL_ON): MockedResponse => ({
  request: { query: MY_NOTIFICATION_PREFERENCES },
  result: { data: { myNotificationPreferences: value } },
  maxUsageCount: 5,
})

describe('useNotificationPreferences (S7, on the server)', () => {
  beforeEach(() => window.localStorage.clear())

  it("shows the account's saved choice, not this phone's copy", async () => {
    window.localStorage.setItem(NOTIFICATION_PREFERENCES_STORAGE_KEY, JSON.stringify(ALL_ON))
    const { result } = renderHook(() => useNotificationPreferences(), {
      wrapper: wrapper([serverHas({ ...ALL_ON, events: false })]),
    })
    await waitFor(() => expect(result.current.onServer).toBe(true))
    expect(result.current.preferences.events).toBe(false)
  })

  it('saves to the account and keeps a copy on this phone', async () => {
    const next = { ...ALL_ON, devotionals: false }
    const { result } = renderHook(() => useNotificationPreferences(), {
      wrapper: wrapper([
        serverHas(ALL_ON),
        { request: { query: UPDATE_MY_NOTIFICATION_PREFERENCES, variables: { input: next } },
          result: { data: { updateMyNotificationPreferences: next } } },
        serverHas(next),
      ]),
    })
    await waitFor(() => expect(result.current.onServer).toBe(true))
    let where = ''
    await act(async () => { where = await result.current.save(next) })
    expect(where).toBe('account')
    expect(JSON.parse(window.localStorage.getItem(NOTIFICATION_PREFERENCES_STORAGE_KEY)!)).toEqual(next)
  })

  it('without preferences on the server (older backend), keeps them on this phone as before', async () => {
    const { result } = renderHook(() => useNotificationPreferences(), {
      wrapper: wrapper([{ request: { query: MY_NOTIFICATION_PREFERENCES }, error: new Error('Cannot query field') }]),
    })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.preferences).toEqual(defaultNotificationPreferences)
    let where = ''
    await act(async () => { where = await result.current.save({ ...ALL_ON, announcements: false }) })
    expect(where).toBe('phone')
    expect(JSON.parse(window.localStorage.getItem(NOTIFICATION_PREFERENCES_STORAGE_KEY)!).announcements).toBe(false)
  })

  it('corrupt stored JSON falls back to defaults until the server answers', () => {
    window.localStorage.setItem(NOTIFICATION_PREFERENCES_STORAGE_KEY, '{not json')
    const { result } = renderHook(() => useNotificationPreferences(), { wrapper: wrapper([]) })
    expect(result.current.preferences).toEqual(defaultNotificationPreferences)
  })
})
