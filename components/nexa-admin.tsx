'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import {
  emptyAccount,
  formatIdr,
  imageOptions,
  rarityLabels,
  rarityOptions,
  type Account,
  type AccountStatus,
  type Rarity,
} from '@/lib/nexa-types'
import type { Order } from '@/lib/nexa-orders'
import { orderStatusLabels, type OrderStatus } from '@/lib/order-status'

type Notice = { ok: boolean; text: string } | null

const blankAccount = (): Account => ({ ...emptyAccount(), code: 'NX-' })

function formatOrderDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

async function callApi(body: Record<string, unknown>) {
  const response = await fetch('/api/accounts', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = (await response.json()) as { message?: string }
  if (!response.ok) throw new Error(data.message ?? 'Permintaan gagal.')
  return data.message ?? 'Tersimpan.'
}

export default function NexaAdmin({
  accounts,
  orders,
  databaseReady,
}: {
  accounts: Account[]
  orders: Order[]
  databaseReady: boolean
}) {
  const router = useRouter()
  const [draft, setDraft] = useState<Account | null>(null)
  const [tagsText, setTagsText] = useState('')
  const [notice, setNotice] = useState<Notice>(null)
  const [pending, startTransition] = useTransition()

  const total = accounts.length
  const available = accounts.filter((account) => account.status === 'available').length
  const soldOut = total - available

  function openNew() {
    setDraft(blankAccount())
    setTagsText('')
    setNotice(null)
  }

  function openEdit(account: Account) {
    setDraft({ ...account })
    setTagsText(account.tags.join(', '))
    setNotice(null)
  }

  function update<K extends keyof Account>(field: K, value: Account[K]) {
    setDraft((current) => (current ? { ...current, [field]: value } : current))
  }

  function setRarity(rarity: Rarity) {
    setDraft((current) => (current ? { ...current, rarity, rarityLabel: rarityLabels[rarity] } : current))
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft) return

    const payload: Account = {
      ...draft,
      tags: tagsText
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    }

    startTransition(async () => {
      try {
        const message = await callApi({ op: 'save', account: payload })
        setNotice({ ok: true, text: message })
        setDraft(null)
        router.refresh()
      } catch (error) {
        setNotice({ ok: false, text: (error as Error).message })
      }
    })
  }

  function remove(account: Account) {
    if (!window.confirm(`Hapus ${account.title} dari stok?`)) return

    startTransition(async () => {
      try {
        const message = await callApi({ op: 'delete', id: account.id })
        setNotice({ ok: true, text: message })
        setDraft(null)
        router.refresh()
      } catch (error) {
        setNotice({ ok: false, text: (error as Error).message })
      }
    })
  }

  function toggleStatus(account: Account) {
    startTransition(async () => {
      try {
        const message = await callApi({ op: 'toggle', id: account.id })
        setNotice({ ok: true, text: message })
        router.refresh()
      } catch (error) {
        setNotice({ ok: false, text: (error as Error).message })
      }
    })
  }

  function updateOrderStatus(order: Order, status: OrderStatus) {
    startTransition(async () => {
      try {
        const response = await fetch(`/api/orders/${order.id}`, {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ status }),
        })
        const data = (await response.json()) as { message?: string }
        if (!response.ok) throw new Error(data.message ?? 'Status gagal diubah.')

        setNotice({ ok: true, text: `${order.id} jadi ${orderStatusLabels[status].toLowerCase()}.` })
        router.refresh()
      } catch (error) {
        setNotice({ ok: false, text: (error as Error).message })
      }
    })
  }

  return (
    <div className="site-shell admin-shell">
      <header className="nav-wrap">
        <nav className="nav container" aria-label="Navigasi admin">
          <Link className="brand" href="/" aria-label="NEXA storefront">
            <span className="brand-mark" aria-hidden="true">
              N<span>/</span>
            </span>
            <span className="brand-name">NEXA <i>/</i> CONTROL ROOM</span>
          </Link>
          <Link className="nav-cta" href="/">
            Lihat storefront <span aria-hidden="true">↗</span>
          </Link>
        </nav>
      </header>

      <main className="container admin-main">
        <div className="admin-intro">
          <div>
            <div className="eyebrow"><span className="pulse-dot" /> STOCK MANAGER</div>
            <h1 className="admin-title">KEEP THE<br /><em>SHELF LIVE.</em></h1>
            <p className="admin-lede">
              Tambah garage, ubah harga, atau tandai sold out. Setiap simpan langsung mengubah storefront.
            </p>
          </div>
          <div className="admin-stats" aria-label="Ringkasan stok">
            <div><strong>{String(total).padStart(2, '0')}</strong><span>total akun</span></div>
            <div><strong>{String(available).padStart(2, '0')}</strong><span>available</span></div>
            <div><strong>{String(soldOut).padStart(2, '0')}</strong><span>sold out</span></div>
          </div>
        </div>

        {notice ? (
          <p className={`admin-notice${notice.ok ? '' : ' is-error'}`} role="status">
            {notice.text}
          </p>
        ) : null}

        <section className="admin-orders" aria-label="Daftar pesanan">
          <div className="admin-list-head">
            <h2>Orders</h2>
            <span className="admin-hint">
              {orders.filter((order) => order.status === 'pending').length} pending / {orders.length} terbaru
            </span>
          </div>

          {!databaseReady ? (
            <p className="admin-notice is-error">Database pesanan belum dikonfigurasi. Simpan DATABASE_URL dulu.</p>
          ) : orders.length === 0 ? (
            <p className="admin-empty-orders">Belum ada pesanan masuk.</p>
          ) : (
            <div className="order-table">
              <div className="order-row order-row-head" aria-hidden="true">
                <span>Pesanan</span>
                <span>Garage</span>
                <span>Pembeli</span>
                <span>Total</span>
                <span>Status</span>
                <span>Aksi</span>
              </div>
              {orders.map((order) => (
                <div className="order-row" key={order.id}>
                  <div className="order-cell">
                    <b>{order.id}</b>
                    <small>{formatOrderDate(order.createdAt)}</small>
                  </div>
                  <div className="order-cell">
                    <b>{order.accountTitle}</b>
                    <small>{order.accountCode} · {order.method === 'qris' ? 'QRIS' : 'Transfer'}</small>
                  </div>
                  <div className="order-cell">
                    <b>{order.buyer.name}</b>
                    <small>{order.buyer.whatsapp}</small>
                  </div>
                  <strong className="admin-price">{formatIdr(order.price)}</strong>
                  <span className={`status-pill status-${order.status}`}>{orderStatusLabels[order.status]}</span>
                  <div className="admin-row-actions">
                    {order.status === 'pending' ? (
                      <button type="button" onClick={() => updateOrderStatus(order, 'paid')} disabled={pending}>
                        Tandai dibayar
                      </button>
                    ) : null}
                    {order.status === 'paid' ? (
                      <button type="button" onClick={() => updateOrderStatus(order, 'done')} disabled={pending}>
                        Selesaikan
                      </button>
                    ) : null}
                    {order.status === 'done' ? <span className="order-done">Selesai</span> : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="admin-layout">
          <section className="admin-list" aria-label="Daftar akun">
            <div className="admin-list-head">
              <h2>Inventory</h2>
              <button className="button button-primary" type="button" onClick={openNew}>
                + Akun baru
              </button>
            </div>

            <div className="admin-table">
              <div className="admin-row admin-row-head" aria-hidden="true">
                <span>Garage</span>
                <span>Harga</span>
                <span>Status</span>
                <span>Aksi</span>
              </div>
              {accounts.map((account) => (
                <div className="admin-row" key={account.id}>
                  <div className="admin-garage">
                    <span className="admin-thumb">
                      <Image src={account.image} alt="" fill sizes="56px" />
                    </span>
                    <span className="admin-garage-text">
                      <b>{account.title}</b>
                      <small>{account.code} · {account.rarityLabel} · LVL {account.level}</small>
                    </span>
                  </div>
                  <strong className="admin-price">{formatIdr(account.price)}</strong>
                  <span className={`admin-pill${account.status === 'soldout' ? ' is-out' : ''}`}>
                    {account.status === 'available' ? 'Available' : 'Sold out'}
                  </span>
                  <div className="admin-row-actions">
                    <button type="button" onClick={() => openEdit(account)} disabled={pending}>
                      Edit
                    </button>
                    <button type="button" onClick={() => toggleStatus(account)} disabled={pending}>
                      {account.status === 'available' ? 'Sold out' : 'Restock'}
                    </button>
                    <button type="button" className="is-danger" onClick={() => remove(account)} disabled={pending}>
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <aside className="admin-editor" aria-label="Form akun">
            {draft ? (
              <form className="admin-form" onSubmit={submit}>
                <div className="admin-form-head">
                  <h2>{draft.id ? 'Edit garage' : 'Garage baru'}</h2>
                  <button type="button" className="admin-close" onClick={() => setDraft(null)} aria-label="Tutup form">
                    ×
                  </button>
                </div>

                <label className="field">
                  <span>Nama garage</span>
                  <input
                    value={draft.title}
                    onChange={(event) => update('title', event.target.value)}
                    placeholder="NIGHT RUNNER"
                    required
                  />
                </label>

                <div className="field-row">
                  <label className="field">
                    <span>Kode</span>
                    <input value={draft.code} onChange={(event) => update('code', event.target.value)} placeholder="NX-050" required />
                  </label>
                  <label className="field">
                    <span>Rarity</span>
                    <select value={draft.rarity} onChange={(event) => setRarity(event.target.value as Rarity)}>
                      {rarityOptions.map((rarity) => (
                        <option value={rarity} key={rarity}>{rarityLabels[rarity]}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="field-row">
                  <label className="field">
                    <span>Harga (Rp)</span>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={draft.price}
                      onChange={(event) => update('price', Number(event.target.value))}
                      required
                    />
                  </label>
                  <label className="field">
                    <span>Level</span>
                    <input
                      type="number"
                      min={0}
                      value={draft.level}
                      onChange={(event) => update('level', Number(event.target.value))}
                    />
                  </label>
                </div>

                <div className="field-row">
                  <label className="field">
                    <span>Cash</span>
                    <input value={draft.cash} onChange={(event) => update('cash', event.target.value)} placeholder="1.2M" />
                  </label>
                  <label className="field">
                    <span>Jumlah mobil</span>
                    <input
                      type="number"
                      min={0}
                      value={draft.cars}
                      onChange={(event) => update('cars', Number(event.target.value))}
                    />
                  </label>
                </div>

                <div className="field-row">
                  <label className="field">
                    <span>Collection</span>
                    <input
                      value={draft.collection}
                      onChange={(event) => update('collection', event.target.value)}
                      placeholder="Midnight Club"
                    />
                  </label>
                  <label className="field">
                    <span>Status</span>
                    <select
                      value={draft.status}
                      onChange={(event) => update('status', event.target.value as AccountStatus)}
                    >
                      <option value="available">Available</option>
                      <option value="soldout">Sold out</option>
                    </select>
                  </label>
                </div>

                <label className="field">
                  <span>Gambar</span>
                  <select value={draft.image} onChange={(event) => update('image', event.target.value)}>
                    {imageOptions.map((image) => (
                      <option value={image} key={image}>{image.replace(/^\/|\.(png|jpg)$/g, '')}</option>
                    ))}
                  </select>
                </label>

                <div className="admin-preview">
                  <Image src={draft.image} alt="Preview gambar akun" fill sizes="120px" />
                </div>

                <label className="field">
                  <span>Deskripsi</span>
                  <textarea
                    rows={4}
                    value={draft.description}
                    onChange={(event) => update('description', event.target.value)}
                    placeholder="Ceritakan isi garage ini."
                  />
                </label>

                <label className="field">
                  <span>Tags (pisahkan dengan koma)</span>
                  <input
                    value={tagsText}
                    onChange={(event) => setTagsText(event.target.value)}
                    placeholder="24 cars, 1.8M cash, Rare parts"
                  />
                </label>

                <div className="admin-form-actions">
                  <button className="button button-primary" type="submit" disabled={pending}>
                    {pending ? 'Menyimpan…' : 'Simpan'} <span aria-hidden="true">↗</span>
                  </button>
                  <button className="admin-ghost" type="button" onClick={() => setDraft(null)} disabled={pending}>
                    Batal
                  </button>
                </div>
              </form>
            ) : (
              <div className="admin-empty">
                <span>NO SELECTION</span>
                <p>Pilih <b>Edit</b> pada satu garage, atau buat akun baru untuk menambah stok.</p>
              </div>
            )}
          </aside>
        </div>
      </main>
    </div>
  )
}
