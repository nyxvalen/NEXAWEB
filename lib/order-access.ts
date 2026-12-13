import { cookies } from 'next/headers'

export const orderAccessCookie = 'nexa_order_access'

const maxStoredOrders = 10

export function parseOrderTokens(raw: string | undefined): Record<string, string> {
  if (!raw) return {}

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const entries = Object.entries(parsed).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
    return Object.fromEntries(entries)
  } catch {
    return {}
  }
}

export function addOrderToken(tokens: Record<string, string>, id: string, token: string): string {
  const next = { ...tokens, [id]: token }
  const trimmed = Object.entries(next).slice(-maxStoredOrders)
  return JSON.stringify(Object.fromEntries(trimmed))
}

export async function readOrderTokens(): Promise<Record<string, string>> {
  const store = await cookies()
  return parseOrderTokens(store.get(orderAccessCookie)?.value)
}
