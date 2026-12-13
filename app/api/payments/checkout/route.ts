import { randomUUID } from 'node:crypto'
import { and, eq, ne } from 'drizzle-orm'
import { NextRequest, NextResponse } from 'next/server'
import { getGarageAccounts } from '@/lib/cms'
import { db } from '@/lib/db'
import { nexaOrders } from '@/lib/db/schema'
import {
  createSekaliPayPayment,
  getSekaliPayMethods,
  SekaliPayRequestError,
  isSekaliPayEnabled,
} from '@/lib/sekalipay'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function appOrigin(request: NextRequest) {
  const configuredOrigin =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : request.nextUrl.origin)

  const parsed = new URL(configuredOrigin)
  if (parsed.protocol !== 'https:' && parsed.hostname !== 'localhost') {
    throw new Error('The application return URL must use HTTPS')
  }

  return parsed.origin
}

function responseError(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    { status, headers: { 'Cache-Control': 'no-store' } },
  )
}

function responseForExistingOrder(
  order: typeof nexaOrders.$inferSelect,
  input: {
    accountId: string
    customerEmail: string
    customerName: string
    customerPhone: string
    paymentCode: string
  },
) {
  const sameIntent =
    order.accountId === input.accountId &&
    order.customerEmail === input.customerEmail &&
    order.customerName === input.customerName &&
    order.customerPhone === input.customerPhone &&
    order.paymentCode === input.paymentCode

  if (!sameIntent) return responseError('ID checkout sudah digunakan untuk order lain.', 409)
  if (order.status === 'awaiting_payment' && order.paymentUrl) {
    return NextResponse.json(
      { paymentUrl: order.paymentUrl },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  }
  if (order.status === 'paid') {
    return NextResponse.json(
      { resultUrl: `/checkout/result?ref=${encodeURIComponent(order.merchantRefId)}` },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  }
  if (order.status === 'failed' || order.status === 'expired') {
    return NextResponse.json(
      { error: 'Order sebelumnya berakhir. Silakan mulai checkout baru.', restartAllowed: true },
      { status: 409, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  if (['creating', 'payment_unknown'].includes(order.status)) return null

  return responseError('Order sebelumnya sedang diproses. Tunggu sebentar lalu coba lagi.', 409)
}

export async function POST(request: NextRequest) {
  if (!isSekaliPayEnabled()) {
    return responseError('Pembayaran online masih dinonaktifkan sampai katalog NEXA diverifikasi.', 503)
  }

  const declaredLength = Number(request.headers.get('content-length') ?? 0)
  if (Number.isFinite(declaredLength) && declaredLength > 12_000) {
    return responseError('Data checkout terlalu besar.', 413)
  }

  let body: unknown
  try {
    const rawBody = await request.text()
    if (Buffer.byteLength(rawBody, 'utf8') > 12_000) {
      return responseError('Data checkout terlalu besar.', 413)
    }
    body = JSON.parse(rawBody)
  } catch {
    return responseError('Data checkout tidak valid.', 400)
  }

  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return responseError('Data checkout tidak valid.', 400)
  }

  const input = body as Record<string, unknown>
  const requestId = typeof input.requestId === 'string' ? input.requestId : ''
  const accountId = typeof input.accountId === 'string' ? input.accountId : ''
  const paymentCode = typeof input.paymentCode === 'string' ? input.paymentCode.trim() : ''
  const customerName = typeof input.customerName === 'string' ? input.customerName.trim() : ''
  const customerEmail =
    typeof input.customerEmail === 'string' ? input.customerEmail.trim().toLowerCase() : ''
  const rawPhone = typeof input.customerPhone === 'string' ? input.customerPhone.trim() : ''
  const customerPhone = rawPhone.replace(/[\s()-]/g, '')

  if (!uuidPattern.test(requestId)) return responseError('ID checkout tidak valid.', 400)
  if (customerName.length < 2 || customerName.length > 120) {
    return responseError('Nama harus berisi 2 sampai 120 karakter.', 400)
  }
  if (customerEmail.length > 254 || !emailPattern.test(customerEmail)) {
    return responseError('Format email tidak valid.', 400)
  }
  if (customerPhone.length > 24 || !/^\+?\d{8,16}$/.test(customerPhone)) {
    return responseError('Nomor telepon harus berisi 8 sampai 16 digit.', 400)
  }
  if (paymentCode.length < 2 || paymentCode.length > 80) {
    return responseError('Pilih metode pembayaran yang tersedia.', 400)
  }

  let insertedOrder: typeof nexaOrders.$inferSelect | undefined
  let existingOrder: typeof nexaOrders.$inferSelect | undefined
  try {
    const [foundOrder] = await db
      .select()
      .from(nexaOrders)
      .where(eq(nexaOrders.requestId, requestId))
      .limit(1)
    existingOrder = foundOrder
  } catch {
    return responseError('Order tidak dapat dimuat. Silakan coba lagi.', 503)
  }

  if (existingOrder) {
    const priorResponse = responseForExistingOrder(existingOrder, {
      accountId,
      customerEmail,
      customerName,
      customerPhone,
      paymentCode,
    })
    if (priorResponse) return priorResponse
    insertedOrder = existingOrder
  } else {
    const accounts = await getGarageAccounts().catch(() => null)
    if (!accounts) return responseError('Katalog belum dapat dimuat. Silakan coba lagi nanti.', 503)

    const account = accounts.find((item) => item.id === accountId)
    if (!account || account.status !== 'available') {
      return responseError('Akun ini tidak tersedia untuk dibeli.', 404)
    }

    let methods
    try {
      methods = await getSekaliPayMethods()
    } catch {
      return responseError(
        'Gateway pembayaran belum siap. Pengelola toko perlu memeriksa konfigurasi SekaliPay.',
        503,
      )
    }

    if (!methods.some((method) => method.code === paymentCode)) {
      return responseError('Metode pembayaran tersebut sudah tidak tersedia.', 400)
    }

    try {
      const [inserted] = await db
        .insert(nexaOrders)
        .values({
          merchantRefId: `NEXA-${randomUUID()}`,
          requestId,
          accountId: account.id,
          amount: account.price,
          currency: 'IDR',
          customerName,
          customerEmail,
          customerPhone,
          paymentCode,
          status: 'creating',
          providerStatus: 'creating',
        })
        .onConflictDoNothing({ target: nexaOrders.requestId })
        .returning()

      insertedOrder = inserted

      if (!insertedOrder) {
        const [racedOrder] = await db
          .select()
          .from(nexaOrders)
          .where(eq(nexaOrders.requestId, requestId))
          .limit(1)

        if (!racedOrder) return responseError('Order tidak dapat dimuat.', 503)
        const raceResponse = responseForExistingOrder(racedOrder, {
          accountId,
          customerEmail,
          customerName,
          customerPhone,
          paymentCode,
        })
        if (raceResponse) return raceResponse
        insertedOrder = racedOrder
      }
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
        return responseError('Garage ini baru saja dipesan pembeli lain. Pilih garage yang masih tersedia.', 409)
      }
      return responseError('Order tidak dapat disimpan. Silakan coba lagi.', 503)
    }
  }

  if (!insertedOrder) return responseError('Order tidak dapat dimuat.', 503)

  try {
    const resultUrl = `${appOrigin(request)}/checkout/result?ref=${encodeURIComponent(insertedOrder.merchantRefId)}`
    const payment = await createSekaliPayPayment({
      amount: insertedOrder.amount,
      customerEmail: insertedOrder.customerEmail,
      customerName: insertedOrder.customerName,
      customerPhone: insertedOrder.customerPhone,
      merchantRefId: insertedOrder.merchantRefId,
      paymentCode: insertedOrder.paymentCode,
      returnUrl: resultUrl,
    })

    if (payment.merchantRefId && payment.merchantRefId !== insertedOrder.merchantRefId) {
      throw new SekaliPayRequestError('SekaliPay returned a different order reference', 502)
    }

    const [updatedOrder] = await db
      .update(nexaOrders)
      .set({
        invoice: payment.invoice,
        paymentUrl: payment.paymentLink,
        providerStatus: 'pending',
        status: 'awaiting_payment',
        updatedAt: new Date(),
      })
      .where(and(eq(nexaOrders.id, insertedOrder.id), ne(nexaOrders.status, 'paid')))
      .returning()

    if (!updatedOrder) {
      const [latestOrder] = await db
        .select()
        .from(nexaOrders)
        .where(eq(nexaOrders.id, insertedOrder.id))
        .limit(1)

      if (latestOrder?.status === 'paid') {
        return NextResponse.json(
          { resultUrl },
          { headers: { 'Cache-Control': 'no-store' } },
        )
      }
      return responseError('Status order berubah. Muat ulang halaman dan periksa status pembayaran.', 409)
    }

    return NextResponse.json(
      { paymentUrl: updatedOrder.paymentUrl },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (error) {
    const isDefinitiveClientError =
      error instanceof SekaliPayRequestError &&
      error.statusCode >= 400 &&
      error.statusCode < 500 &&
      error.statusCode !== 409

    await db
      .update(nexaOrders)
      .set({
        status: isDefinitiveClientError ? 'failed' : 'payment_unknown',
        providerStatus: isDefinitiveClientError ? 'request_rejected' : 'result_unknown',
        updatedAt: new Date(),
      })
      .where(and(eq(nexaOrders.id, insertedOrder.id), ne(nexaOrders.status, 'paid')))

    if (isDefinitiveClientError) {
      return NextResponse.json(
        { error: 'SekaliPay menolak permintaan pembayaran. Periksa data checkout lalu coba lagi.', restartAllowed: true },
        { status: 400, headers: { 'Cache-Control': 'no-store' } },
      )
    }

    return responseError(
      'Status pembuatan pembayaran belum dapat dipastikan. Jangan membuat order lain dulu; periksa kembali sebentar lagi.',
      502,
    )
  }
}
