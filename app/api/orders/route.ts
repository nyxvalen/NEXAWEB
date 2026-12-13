import { NextResponse, type NextRequest } from 'next/server'
import { getAccounts } from '@/lib/nexa-accounts'
import { createOrder, type OrderBuyer } from '@/lib/nexa-orders'
import { addOrderToken, orderAccessCookie, parseOrderTokens } from '@/lib/order-access'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  let payload: { accountId?: string; buyer?: Partial<OrderBuyer>; method?: string }

  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ message: 'Body request tidak valid.' }, { status: 400 })
  }

  const accounts = await getAccounts()
  const account = accounts.find((item) => item.id === payload.accountId)

  if (!account) {
    return NextResponse.json({ message: 'Akun tidak ditemukan.' }, { status: 404 })
  }
  if (account.status === 'soldout') {
    return NextResponse.json({ message: 'Akun ini sudah sold out.' }, { status: 409 })
  }

  const buyer = payload.buyer ?? {}
  const name = String(buyer.name ?? '').trim()
  const whatsapp = String(buyer.whatsapp ?? '').trim()
  const gameId = String(buyer.gameId ?? '').trim()

  if (!name) return NextResponse.json({ message: 'Nama pembeli wajib diisi.' }, { status: 400 })
  if (!whatsapp) return NextResponse.json({ message: 'Nomor WhatsApp wajib diisi.' }, { status: 400 })
  if (!gameId) return NextResponse.json({ message: 'ID game wajib diisi.' }, { status: 400 })

  let created: Awaited<ReturnType<typeof createOrder>>

  try {
    created = await createOrder({
      account,
      method: payload.method === 'qris' ? 'qris' : 'transfer',
      buyer: {
        name,
        whatsapp,
        gameId,
        email: String(buyer.email ?? '').trim(),
        note: String(buyer.note ?? '').trim(),
      },
    })
  } catch (error) {
    const message = (error as Error).message
    return NextResponse.json(
      { message: message.includes('DATABASE_URL') ? 'Database pesanan belum dikonfigurasi.' : 'Pesanan gagal disimpan. Coba lagi.' },
      { status: 503 },
    )
  }

  const tokens = addOrderToken(
    parseOrderTokens(request.cookies.get(orderAccessCookie)?.value),
    created.order.id,
    created.token,
  )

  const response = NextResponse.json({ order: created.order }, { status: 201 })
  response.cookies.set(orderAccessCookie, tokens, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })

  return response
}
