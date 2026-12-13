import { eq } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { nexaOrders } from '@/lib/db/schema'
import { reconcileSekaliPayOrder } from '@/lib/payments/reconcile'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const referencePattern = /^NEXA-[0-9a-f-]{36}$/i

export async function GET(request: NextRequest) {
  const merchantRefId = request.nextUrl.searchParams.get('ref')?.trim() ?? ''
  if (!referencePattern.test(merchantRefId)) {
    return NextResponse.json({ error: 'Referensi order tidak valid.' }, { status: 400 })
  }

  const [order] = await db
    .select()
    .from(nexaOrders)
    .where(eq(nexaOrders.merchantRefId, merchantRefId))
    .limit(1)

  if (!order) return NextResponse.json({ error: 'Order tidak ditemukan.' }, { status: 404 })

  const currentOrder = await reconcileSekaliPayOrder(order)

  return NextResponse.json(
    {
      accountId: currentOrder.accountId,
      amount: currentOrder.amount,
      currency: currentOrder.currency,
      merchantRefId: currentOrder.merchantRefId,
      status: currentOrder.status,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
