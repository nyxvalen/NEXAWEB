import { and, eq, ne } from 'drizzle-orm'
import { db } from '@/lib/db'
import { nexaOrders, type NexaOrder } from '@/lib/db/schema'
import {
  getSekaliPayPaymentStatus,
  getSekaliPayTerminalStatus,
  isSekaliPayPaidStatus,
} from '@/lib/sekalipay'

export async function reconcileSekaliPayOrder(order: NexaOrder): Promise<NexaOrder> {
  if (!['creating', 'awaiting_payment', 'payment_unknown'].includes(order.status)) return order

  try {
    const remote = await getSekaliPayPaymentStatus(order.merchantRefId)
    if (remote.merchantRefId && remote.merchantRefId !== order.merchantRefId) return order
    if (remote.invoice && order.invoice && remote.invoice !== order.invoice) return order

    if (isSekaliPayPaidStatus(remote.status)) {
      if (remote.amount !== order.amount || remote.currency !== 'IDR') return order

      await db
        .update(nexaOrders)
        .set({
          status: 'paid',
          providerStatus: remote.status,
          invoice: remote.invoice ?? order.invoice,
          paidAt: new Date(),
          updatedAt: new Date(),
        })
        .where(and(eq(nexaOrders.id, order.id), ne(nexaOrders.status, 'paid')))
    } else {
      const terminalStatus = getSekaliPayTerminalStatus(remote.status)
      if (terminalStatus) {
        await db
          .update(nexaOrders)
          .set({
            status: terminalStatus,
            providerStatus: remote.status,
            invoice: remote.invoice ?? order.invoice,
            updatedAt: new Date(),
          })
          .where(and(eq(nexaOrders.id, order.id), ne(nexaOrders.status, 'paid')))
      }
    }

    const [freshOrder] = await db
      .select()
      .from(nexaOrders)
      .where(eq(nexaOrders.id, order.id))
      .limit(1)

    return freshOrder ?? order
  } catch {
    return order
  }
}
