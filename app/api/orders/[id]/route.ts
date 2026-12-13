import { NextResponse, type NextRequest } from 'next/server'
import { setOrderStatus } from '@/lib/nexa-orders'
import { isOrderStatus } from '@/lib/order-status'

export const dynamic = 'force-dynamic'

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  let payload: { status?: unknown }
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ message: 'Body request tidak valid.' }, { status: 400 })
  }

  if (!isOrderStatus(payload.status)) {
    return NextResponse.json({ message: 'Status tidak dikenal.' }, { status: 400 })
  }

  try {
    const order = await setOrderStatus(id, payload.status)
    if (!order) return NextResponse.json({ message: 'Pesanan tidak ditemukan.' }, { status: 404 })

    return NextResponse.json({ order })
  } catch (error) {
    const message = (error as Error).message
    return NextResponse.json(
      { message: message.includes('DATABASE_URL') ? 'Database pesanan belum dikonfigurasi.' : 'Status gagal diubah.' },
      { status: 503 },
    )
  }
}
