import { NextResponse } from 'next/server'
import { getSekaliPayMethods, isSekaliPayEnabled } from '@/lib/sekalipay'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  if (!isSekaliPayEnabled()) {
    return NextResponse.json(
      { error: 'Pembayaran online masih dinonaktifkan sampai katalog NEXA diverifikasi.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  try {
    const methods = await getSekaliPayMethods()
    return NextResponse.json(
      { methods },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch {
    return NextResponse.json(
      { error: 'Metode pembayaran belum dapat dimuat. Pengelola toko perlu memeriksa konfigurasi SekaliPay.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
