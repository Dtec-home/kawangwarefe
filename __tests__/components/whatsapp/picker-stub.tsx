/**
 * A plain text input standing in for <WhatsAppGroupPicker> in tests that render
 * the campaign form without Apollo (S5). Use with:
 *   vi.mock('@/components/whatsapp/whatsapp-group-picker', () => import('../../whatsapp/picker-stub'))
 */
import React from 'react'

export const NOT_IN_LIST_WARNING = "This group is not in the linked WhatsApp's groups."

export function WhatsAppGroupPicker({ id, value, onChange }: { id?: string; value: string; onChange: (v: string) => void }) {
  return <input id={id} value={value} onChange={(e) => onChange(e.target.value)} />
}
