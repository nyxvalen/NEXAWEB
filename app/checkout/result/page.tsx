import Link from 'next/link'
import { notFound } from 'next/navigation'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { nexaOrders } from '@/lib/db/schema'
import { formatIdr } from '@/lib/nexa-accounts'
import { getGarageAccounts } from '@/lib/cms'
import { reconcileSekaliPayOrder } from '@/lib/payments/reconcile'

export const dynamic = 'force-dynamic'

const referencePattern = /^NEXA-[0-9a-f-]{36}$/i

type CheckoutResultPageProps = {
  searchParams: Promise<{ ref?: string | string[] }>
}

export default async function CheckoutResultPage({ searchParams }: CheckoutResultPageProps) {
  const params = await searchParams
  const merchantRefId = typeof params.ref === 'string' ? params.ref.trim() : ''
  if (!referencePattern.test(merchantRefId)) notFound()

  const [order] = await db
    .select()
    .from(nexaOrders)
    .where(eq(nexaOrders.merchantRefId, merchantRefId))
    .limit(1)

  if (!order) notFound()

  const currentOrder = await reconcileSekaliPayOrder(order)
  const accounts = await getGarageAccounts().catch(() => [])
  const account = accounts.find((item) => item.id === currentOrder.accountId)
  const isPaid = currentOrder.status === 'paid'
  const isTerminal = currentOrder.status === 'failed' || currentOrder.status === 'expired'

  return (
    <main className="checkout-result-shell">
      <section className="checkout-result-panel" aria-labelledby="checkout-result-title">
        <div className="eyebrow"><span className="pulse-dot" /> NEXA / PAYMENT STATUS</div>
        <p className="checkout-result-state">
          {isPaid ? 'PAYMENT VERIFIED' : isTerminal ? 'PAYMENT NOT COMPLETED' : 'AWAITING CONFIRMATION'}
        </p>
        <h1 id="checkout-result-title">
          {isPaid ? <>YOU&apos;RE<br /><em>LOCKED IN.</em></> : isTerminal ? <>ORDER<br /><em>PAUSED.</em></> : <>PAYMENT<br /><em>IN MOTION.</em></>}
        </h1>
        <p className="checkout-result-copy">
          {isPaid
            ? 'Pembayaran sudah diverifikasi SekaliPay. Tim NEXA akan menindaklanjuti proses serah-terima akun.'
            : isTerminal
              ? 'Pembayaran belum berhasil diselesaikan. Mulai checkout baru dari garage jika kamu ingin mencoba lagi.'
              : 'Pembayaran belum terkonfirmasi. Status ini diperiksa langsung ke SekaliPay; halaman ini bisa dimuat ulang untuk mengecek lagi.'}
        </p>
        <dl className="checkout-result-details">
          <div><dt>ORDER</dt><dd>{currentOrder.merchantRefId}</dd></div>
          <div><dt>GARAGE</dt><dd>{account?.title ?? currentOrder.accountId}</dd></div>
          <div><dt>TOTAL</dt><dd>{formatIdr(currentOrder.amount)}</dd></div>
          <div><dt>STATUS</dt><dd>{currentOrder.status.replaceAll('_', ' ').toUpperCase()}</dd></div>
          {currentOrder.invoice ? <div><dt>INVOICE</dt><dd>{currentOrder.invoice}</dd></div> : null}
        </dl>
        <div className="checkout-result-actions">
          {!isPaid && !isTerminal ? (
            <Link className="button button-primary" href={`/checkout/result?ref=${encodeURIComponent(merchantRefId)}&refresh=${Date.now()}`}>
              Periksa lagi <span aria-hidden="true">↻</span>
            </Link>
          ) : null}
          <Link className="text-link" href="/">Kembali ke garage <span aria-hidden="true">↗</span></Link>
        </div>
        <p className="checkout-result-footnote">Pembayaran diproses secara aman oleh SekaliPay. Jangan tutup halaman pembayaran sebelum instruksi gateway selesai.</p>
      </section>
    </main>
  )
}
