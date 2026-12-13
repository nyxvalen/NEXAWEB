import { and, eq, ne } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { nexaOrders } from '@/lib/db/schema'
import { reconcileSekaliPayOrder } from '@/lib/payments/reconcile'
import {
  getSekaliPayTerminalStatus,
  isSekaliPayPaidStatus,
  readWebhookEvent,
  verifySekaliPayWebhook,
} from '@/lib/sekalipay'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const declaredLength = Number(request.headers.get('content-length') ?? 0)
  if (Number.isFinite(declaredLength) && declaredLength > 24_000) {
    return NextResponse.json({ error: 'Payload terlalu besar.' }, { status: 413 })
  }

  const rawBody = await request.text()
  if (Buffer.byteLength(rawBody, 'utf8') > 24_000) {
    return NextResponse.json({ error: 'Payload terlalu besar.' }, { status: 413 })
  }

  let signatureIsValid = false
  try {
    signatureIsValid = verifySekaliPayWebhook(rawBody, request.headers.get('x-signature'))
  } catch {
    return NextResponse.json({ error: 'Webhook belum dikonfigurasi.' }, { status: 503 })
  }

  if (!signatureIsValid) {
    return NextResponse.json({ error: 'Signature webhook tidak valid.' }, { status: 401 })
  }

  let event
  try {
    event = readWebhookEvent(rawBody)
  } catch {
    return NextResponse.json({ error: 'Payload webhook tidak valid.' }, { status: 400 })
  }

  if (!event.merchantRefId || event.merchantRefId.length > 64 || !event.status) {
    return NextResponse.json({ error: 'Data webhook tidak lengkap.' }, { status: 400 })
  }

  const [order] = await db
    .select()
    .from(nexaOrders)
    .where(eq(nexaOrders.merchantRefId, event.merchantRefId))
    .limit(1)

  if (!order) return NextResponse.json({ error: 'Order tidak ditemukan.' }, { status: 404 })
  if (event.invoice && order.invoice && event.invoice !== order.invoice) {
    return NextResponse.json({ error: 'Invoice tidak cocok dengan order.' }, { status: 409 })
  }
  if (event.amount !== null && (!Number.isSafeInteger(event.amount) || event.amount !== order.amount)) {
    return NextResponse.json({ error: 'Nominal pembayaran tidak cocok.' }, { status: 409 })
  }

  if (isSekaliPayPaidStatus(event.status)) {
    const reconciled = await reconcileSekaliPayOrder(order)
    return NextResponse.json(
      { received: true, confirmed: reconciled.status === 'paid' },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const terminalStatus = getSekaliPayTerminalStatus(event.status)
  if (terminalStatus && order.status !== 'paid') {
    await db
      .update(nexaOrders)
      .set({
        status: terminalStatus,
        providerStatus: event.status,
        invoice: event.invoice ?? order.invoice,
        updatedAt: new Date(),
      })
      .where(and(eq(nexaOrders.id, order.id), ne(nexaOrders.status, 'paid')))
  }

  return NextResponse.json(
    { received: true },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
