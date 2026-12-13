import type { Metadata } from 'next'
import NexaAdmin from '@/components/nexa-admin'
import { getAccounts } from '@/lib/nexa-accounts'
import { hasDatabase } from '@/lib/db'
import { listOrders, type Order } from '@/lib/nexa-orders'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'NEXA — Stock manager',
  description: 'Panel admin NEXA untuk mengatur stok garage dan pesanan.',
}

export default async function AdminPage() {
  const accounts = await getAccounts()
  const databaseReady = hasDatabase()
  let orders: Order[] = []

  if (databaseReady) {
    orders = await listOrders().catch(() => [])
  }

  return <NexaAdmin accounts={accounts} orders={orders} databaseReady={databaseReady} />
}
