import { describe, it, expect } from 'vitest'
import { formatPhoneLocal, maskPhone } from '@/lib/phone/mask'

describe('maskPhone', () => {
  it('masks a 254 number to local form', () => {
    expect(maskPhone('254712345678')).toBe('0712 ••• 678')
  })
  it('masks a local number', () => {
    expect(maskPhone('0712345678')).toBe('0712 ••• 678')
  })
  it('ignores spaces and plus signs', () => {
    expect(maskPhone('+254 712 345 678')).toBe('0712 ••• 678')
  })
  it('never reveals a short value', () => {
    expect(maskPhone('12345')).toBe('•••••')
  })
  it('shows a dash for nothing', () => {
    expect(maskPhone('')).toBe('—')
    expect(maskPhone(null)).toBe('—')
  })
})

describe('formatPhoneLocal', () => {
  it('formats a 254 number', () => {
    expect(formatPhoneLocal('254712345678')).toBe('0712 345 678')
  })
})
