import 'server-only'
import { inArray } from 'drizzle-orm'
import { createCms } from 'v0-cms'
import config from '@/v0-cms.config'
import { db } from '@/lib/db'
import { nexaOrders } from '@/lib/db/schema'
import type { Account } from '@/lib/nexa-accounts'

export const cms = createCms({ config })

export async function getGarageAccounts(): Promise<Account[]> {
  const [entries, reservedOrders] = await Promise.all([
    cms.getEntries('garages'),
    db
      .select({ accountId: nexaOrders.accountId })
      .from(nexaOrders)
      .where(inArray(nexaOrders.status, ['creating', 'awaiting_payment', 'payment_unknown', 'paid'])),
  ])
  const reservedAccountIds = new Set(reservedOrders.map((order) => order.accountId))

  return entries
    .filter((entry) => entry.data.status === 'published')
    .map((entry) => ({
      id: entry.slug,
      title: entry.title,
      code: entry.data.code,
      rarity: entry.data.rarity,
      rarityLabel: entry.data.rarityLabel,
      price: entry.data.price,
      level: entry.data.level,
      cash: entry.data.cash,
      cars: entry.data.cars,
      collection: entry.data.collection,
      status: entry.data.inventoryStatus === 'soldout' || reservedAccountIds.has(entry.slug) ? 'soldout' : 'available',
      statusLabel: entry.data.inventoryStatus === 'soldout'
        ? 'Gone for now'
        : reservedAccountIds.has(entry.slug)
          ? 'Reserved'
          : 'Ready to ship',
      image: entry.data.image,
      description: entry.data.description,
      tags: entry.data.tags,
    }))
}
