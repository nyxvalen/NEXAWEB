'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { formatIdr, type Account } from '@/lib/nexa-types'
import type { Order } from '@/lib/nexa-orders'

const supportEmail = 'hello@nexa.id'

// Ganti data rekening ini dengan rekening asli sebelum dipakai publik.
const bank = { name: 'BCA', number: '8800 1234 5678', holder: 'NEXA GARAGE' }

type Method = 'transfer' | 'qris'

type Buyer = {
  name: string
  whatsapp: string
  email: string
  gameId: string
  note: string
  method: Method
  agree: boolean
}

const emptyBuyer: Buyer = {
  name: '',
  whatsapp: '',
  email: '',
  gameId: '',
  note: '',
  method: 'transfer',
  agree: false,
}

function buyerFromOrder(order: Order | null): Buyer {
  if (!order) return emptyBuyer
  return {
    name: order.buyer.name,
    whatsapp: order.buyer.whatsapp,
    email: order.buyer.email,
    gameId: order.buyer.gameId,
    note: order.buyer.note,
    method: order.method,
    agree: true,
  }
}

function OrderSummary({ account }: { account: Account }) {
  return (
    <aside className="checkout-summary" aria-label="Ringkasan pesanan">
      <div className="summary-card">
        <div className="summary-visual">
          <Image
            src={account.image}
            alt={`Mobil untuk akun ${account.title}`}
            fill
            sizes="(max-width: 1000px) 90vw, 360px"
          />
          <span className={`rarity rarity-${account.rarity}`}>{account.rarityLabel}</span>
        </div>
        <div className="summary-body">
          <span className="summary-kicker">{account.code} · {account.collection}</span>
          <h2>{account.title}</h2>
          <div className="summary-specs">
            <span><b>LVL</b> {account.level}</span>
            <span><b>CASH</b> {account.cash}</span>
            <span><b>CARS</b> {account.cars}</span>
          </div>
          <ul className="summary-tags">
            {account.tags.map((tag) => <li key={tag}>{tag}</li>)}
          </ul>
          <div className="summary-total">
            <span>Total bayar</span>
            <strong>{formatIdr(account.price)}</strong>
          </div>
          <p className="summary-note">Detail akun dikirim setelah pembayaran terverifikasi.</p>
        </div>
      </div>
    </aside>
  )
}

function Steps({ current }: { current: 2 | 3 }) {
  const steps = [
    { no: '01', label: 'Ringkasan akun' },
    { no: '02', label: 'Data pembeli' },
    { no: '03', label: 'Pembayaran' },
  ]

  return (
    <ol className="checkout-steps" aria-label="Langkah pesanan">
      {steps.map((step, index) => {
        const number = (index + 1) as 1 | 2 | 3
        const state = number < current ? 'is-done' : number === current ? 'is-active' : ''
        return (
          <li className={`checkout-step ${state}`.trim()} key={step.no} aria-current={number === current ? 'step' : undefined}>
            <span className="step-no">{number < current ? '✓' : step.no}</span>
            <span className="step-label">{step.label}</span>
          </li>
        )
      })}
    </ol>
  )
}

export default function NexaCheckout({
  account,
  initialOrder,
}: {
  account: Account
  initialOrder: Order | null
}) {
  const router = useRouter()
  const [buyer, setBuyer] = useState<Buyer>(() => buyerFromOrder(initialOrder))
  const [order, setOrder] = useState<Order | null>(initialOrder)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  const soldOut = account.status === 'soldout' && !order
  const currentStep: 2 | 3 = order ? 3 : 2

  function update<K extends keyof Buyer>(field: K, value: Buyer[K]) {
    setBuyer((current) => ({ ...current, [field]: value }))
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    startTransition(async () => {
      try {
        const response = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            accountId: account.id,
            method: buyer.method,
            buyer: {
              name: buyer.name,
              whatsapp: buyer.whatsapp,
              email: buyer.email,
              gameId: buyer.gameId,
              note: buyer.note,
            },
          }),
        })
        const data = (await response.json()) as { order?: Order; message?: string }
        if (!response.ok || !data.order) throw new Error(data.message ?? 'Pesanan gagal dibuat.')

        setOrder(data.order)
        router.replace(`/checkout/${account.id}?order=${data.order.id}`, { scroll: false })
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } catch (cause) {
        setError((cause as Error).message)
      }
    })
  }

  function changeData() {
    setOrder(null)
    setError(null)
    router.replace(`/checkout/${account.id}`, { scroll: false })
  }

  const paidName = order?.buyer.name ?? buyer.name
  const paidWhatsapp = order?.buyer.whatsapp ?? buyer.whatsapp
  const paidMethod = order?.method ?? buyer.method

  const mailSubject = order ? `Bukti pembayaran ${order.id} - ${account.title}` : ''
  const mailBody = order
    ? [
        `Halo NEXA, ini bukti pembayaran saya.`,
        ``,
        `Nomor pesanan: ${order.id}`,
        `Akun: ${account.title} (${account.code})`,
        `Total: ${formatIdr(account.price)}`,
        `Metode: ${order.method === 'transfer' ? `Transfer bank ${bank.name}` : 'QRIS'}`,
        `Nama: ${order.buyer.name}`,
        `WhatsApp: ${order.buyer.whatsapp}`,
        `Email: ${order.buyer.email || '-'}`,
        `ID game: ${order.buyer.gameId}`,
        order.buyer.note ? `Catatan: ${order.buyer.note}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    : ''
  const mailHref = `mailto:${supportEmail}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`

  return (
    <div className="site-shell checkout-shell">
      <header className="nav-wrap">
        <nav className="nav container" aria-label="Navigasi checkout">
          <Link className="brand" href="/" aria-label="NEXA storefront">
            <span className="brand-mark" aria-hidden="true">
              N<span>/</span>
            </span>
            <span className="brand-name">NEXA <i>/</i> CHECKOUT</span>
          </Link>
          <Link className="nav-cta" href="/#inventory">
            Kembali ke garage <span aria-hidden="true">↖</span>
          </Link>
        </nav>
      </header>

      <main className="container checkout-main">
        <div className="checkout-head">
          <div className="eyebrow"><span className="pulse-dot" /> SECURE YOUR GARAGE</div>
          <h1 className="checkout-title">{order ? <>PESANAN<br /><em>DITERIMA.</em></> : <>ISI DATA.<br /><em>AMBIL GARAGE.</em></>}</h1>
          <p className="checkout-lede">
            {order
              ? 'Selesaikan pembayaran, lalu kirim bukti. Pit crew NEXA mengirim detail akun setelah dana masuk.'
              : 'Cek ringkasan akun, isi data pembeli, lalu pilih cara bayar. Butuh sekitar dua menit.'}
          </p>
          <Steps current={currentStep} />
        </div>

        {soldOut ? (
          <div className="checkout-layout">
            <section className="checkout-block checkout-soldout">
              <span className="block-kicker">SOLD OUT</span>
              <h2>{account.title} sudah diambil.</h2>
              <p>Garage ini sudah terjual. Masukkan namamu ke waitlist, dan pit crew akan menghubungi saat unit serupa masuk.</p>
              <a
                className="button button-primary"
                href={`mailto:${supportEmail}?subject=${encodeURIComponent(`Waitlist - ${account.title}`)}`}
              >
                Masuk waitlist <span aria-hidden="true">↗</span>
              </a>
              <Link className="text-link checkout-back" href="/#inventory">
                Lihat garage lain <span aria-hidden="true">↗</span>
              </Link>
            </section>
            <OrderSummary account={account} />
          </div>
        ) : order ? (
          <div className="checkout-layout">
            <section className="checkout-block" aria-label="Instruksi pembayaran">
              <div className="done-head">
                <span className="block-kicker">LANGKAH 03 / PEMBAYARAN</span>
                <h2>Nomor pesanan</h2>
                <p className="order-number">{order.id}</p>
              </div>

              <p className="checkout-copy">
                Pesanan untuk <b>{paidName}</b> sudah dicatat. Bayar {formatIdr(account.price)} dengan metode di
                bawah, lalu kirim bukti. Detail akun dikirim ke WhatsApp <b>{paidWhatsapp}</b>.
              </p>

              {paidMethod === 'transfer' ? (
                <div className="pay-card">
                  <span className="block-kicker">TRANSFER BANK</span>
                  <dl className="pay-details">
                    <div><dt>Bank</dt><dd>{bank.name}</dd></div>
                    <div><dt>Nomor rekening</dt><dd>{bank.number}</dd></div>
                    <div><dt>Atas nama</dt><dd>{bank.holder}</dd></div>
                    <div><dt>Nominal</dt><dd>{formatIdr(account.price)}</dd></div>
                  </dl>
                  <p className="pay-hint">Tulis {order.id} di berita transfer supaya pesanan cepat dicocokkan.</p>
                </div>
              ) : (
                <div className="pay-card">
                  <span className="block-kicker">QRIS</span>
                  <p className="checkout-copy">
                    Minta QRIS ke pit crew lewat WhatsApp atau email. Kirim nomor pesanan {order.id} sebagai acuan.
                  </p>
                  <a className="text-link" href={`mailto:${supportEmail}?subject=${encodeURIComponent(`Minta QRIS ${order.id}`)}`}>
                    Minta kode QRIS <span aria-hidden="true">↗</span>
                  </a>
                </div>
              )}

              <ol className="pay-steps">
                <li><b>01</b> Transfer sesuai nominal sampai digit terakhir.</li>
                <li><b>02</b> Kirim bukti transfer ke pit crew.</li>
                <li><b>03</b> Terima detail akun, biasanya di bawah 15 menit.</li>
              </ol>

              <div className="done-actions">
                <a className="button button-primary" href={mailHref}>
                  Kirim bukti bayar <span aria-hidden="true">↗</span>
                </a>
                <button className="admin-ghost" type="button" onClick={changeData}>
                  Ubah data
                </button>
              </div>
            </section>
            <OrderSummary account={account} />
          </div>
        ) : (
          <div className="checkout-layout">
            <form className="checkout-block checkout-form" onSubmit={submit}>
              <fieldset className="checkout-fieldset">
                <legend>
                  <span className="block-kicker">LANGKAH 02 / DATA PEMBELI</span>
                  <h2>Data pembeli</h2>
                </legend>

                <div className="checkout-fields">
                  <label className="field">
                    <span>Nama lengkap</span>
                    <input
                      value={buyer.name}
                      onChange={(event) => update('name', event.target.value)}
                      placeholder="Nama sesuai rekening"
                      autoComplete="name"
                      required
                    />
                  </label>
                  <label className="field">
                    <span>Nomor WhatsApp</span>
                    <input
                      value={buyer.whatsapp}
                      onChange={(event) => update('whatsapp', event.target.value)}
                      placeholder="08xx xxxx xxxx"
                      inputMode="tel"
                      autoComplete="tel"
                      required
                    />
                  </label>
                  <label className="field">
                    <span>Email (opsional)</span>
                    <input
                      type="email"
                      value={buyer.email}
                      onChange={(event) => update('email', event.target.value)}
                      placeholder="kamu@email.com"
                      autoComplete="email"
                    />
                  </label>
                  <label className="field">
                    <span>ID / username game</span>
                    <input
                      value={buyer.gameId}
                      onChange={(event) => update('gameId', event.target.value)}
                      placeholder="Username CarX Street"
                      required
                    />
                  </label>
                </div>

                <label className="field">
                  <span>Catatan untuk pit crew (opsional)</span>
                  <textarea
                    rows={3}
                    value={buyer.note}
                    onChange={(event) => update('note', event.target.value)}
                    placeholder="Contoh: tolong kirim detail lewat WhatsApp setelah jam 19.00."
                  />
                </label>
              </fieldset>

              <fieldset className="checkout-fieldset">
                <legend>
                  <span className="block-kicker">METODE PEMBAYARAN</span>
                  <h2>Pilih cara bayar</h2>
                </legend>

                <div className="pay-options">
                  <label className={`pay-option${buyer.method === 'transfer' ? ' is-active' : ''}`}>
                    <input
                      type="radio"
                      name="method"
                      value="transfer"
                      checked={buyer.method === 'transfer'}
                      onChange={() => update('method', 'transfer')}
                    />
                    <span className="pay-option-title">Transfer bank {bank.name}</span>
                    <small>Verifikasi manual, 5–15 menit</small>
                  </label>
                  <label className={`pay-option${buyer.method === 'qris' ? ' is-active' : ''}`}>
                    <input
                      type="radio"
                      name="method"
                      value="qris"
                      checked={buyer.method === 'qris'}
                      onChange={() => update('method', 'qris')}
                    />
                    <span className="pay-option-title">QRIS</span>
                    <small>Scan dari e-wallet atau m-banking</small>
                  </label>
                </div>

                <label className="checkout-agree">
                  <input
                    type="checkbox"
                    checked={buyer.agree}
                    onChange={(event) => update('agree', event.target.checked)}
                    required
                  />
                  <span>Saya sudah cek kode akun dan setuju detail garansi yang berlaku.</span>
                </label>

                {error ? (
                  <p className="checkout-error" role="alert">{error}</p>
                ) : null}

                <div className="checkout-actions">
                  <button className="button button-primary" type="submit" disabled={pending}>
                    {pending ? 'Menyimpan…' : 'Buat pesanan'} <span aria-hidden="true">→</span>
                  </button>
                  <span className="checkout-total-inline">Total {formatIdr(account.price)}</span>
                </div>
              </fieldset>
            </form>

            <OrderSummary account={account} />
          </div>
        )}
      </main>
    </div>
  )
}
