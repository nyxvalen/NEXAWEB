import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import NexaCheckout from '@/components/nexa-checkout'
import { getAccounts } from '@/lib/nexa-accounts'
import { getOrderForBuyer } from '@/lib/nexa-orders'
import { readOrderTokens } from '@/lib/order-access'

export const dynamic = 'force-dynamic'

type CheckoutPageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ order?: string }>
}

async function findAccount(id: string) {
  const accounts = await getAccounts()
  return accounts.find((account) => account.id === id) ?? null
}

export async function generateMetadata({ params }: CheckoutPageProps): Promise<Metadata> {
  const { id } = await params
  const account = await findAccount(id)

  if (!account) return { title: 'NEXA — Akun tidak ditemukan' }

  return {
    title: `NEXA — Pesan ${account.title}`,
    description: `Checkout akun ${account.title} (${account.code}) di NEXA.`,
  }
}

export default async function CheckoutPage({ params, searchParams }: CheckoutPageProps) {
  const [{ id }, { order: orderId }] = await Promise.all([params, searchParams])
  const account = await findAccount(id)

  if (!account) notFound()

  const tokens = await readOrderTokens()
  const token = orderId ? tokens[orderId] : undefined

  // Tanpa token milik browser ini, jangan tampilkan pesanan atau data pembeli.
  if (orderId && !token) notFound()

  const savedOrder = orderId && token ? await getOrderForBuyer(orderId, token).catch(() => null) : null

  if (orderId && (!savedOrder || savedOrder.accountId !== account.id)) notFound()

  return <NexaCheckout account={account} initialOrder={savedOrder} />
}
