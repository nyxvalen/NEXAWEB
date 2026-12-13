import { NextResponse } from 'next/server'
import { getAccounts, saveAccounts } from '@/lib/nexa-accounts'
import type { Account, Rarity } from '@/lib/nexa-types'
import { rarityLabels, statusLabels } from '@/lib/nexa-types'

export const dynamic = 'force-dynamic'

type Payload =
  | { op: 'save'; account: Account }
  | { op: 'delete'; id: string }
  | { op: 'toggle'; id: string }

function slugify(title: string) {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function normalize(input: Account): Account {
  const rarity = (input.rarity || 'elite') as Rarity

  return {
    ...input,
    id: input.id,
    title: input.title.trim().toUpperCase(),
    code: input.code.trim().toUpperCase(),
    rarity,
    rarityLabel: rarityLabels[rarity] ?? input.rarityLabel,
    status: input.status === 'soldout' ? 'soldout' : 'available',
    statusLabel: statusLabels[input.status === 'soldout' ? 'soldout' : 'available'],
    price: Math.max(0, Math.round(Number(input.price) || 0)),
    level: Math.max(0, Math.round(Number(input.level) || 0)),
    cars: Math.max(0, Math.round(Number(input.cars) || 0)),
    cash: String(input.cash ?? '').trim() || '0',
    collection: String(input.collection ?? '').trim() || 'Unassigned',
    description: String(input.description ?? '').trim(),
    image: input.image || '/nexa-hero.png',
    tags: Array.isArray(input.tags)
      ? input.tags.map((tag) => String(tag).trim()).filter(Boolean)
      : String(input.tags ?? '')
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean),
    createdAt: input.createdAt || new Date().toISOString().slice(0, 10),
  }
}

export async function GET() {
  const accounts = await getAccounts()
  return NextResponse.json({ accounts })
}

export async function POST(request: Request) {
  let payload: Payload

  try {
    payload = (await request.json()) as Payload
  } catch {
    return NextResponse.json({ message: 'Body request tidak valid.' }, { status: 400 })
  }

  const accounts = await getAccounts()

  if (payload.op === 'save') {
    const input = payload.account
    if (!input || !String(input.title ?? '').trim()) {
      return NextResponse.json({ message: 'Judul akun wajib diisi.' }, { status: 400 })
    }
    if (!String(input.code ?? '').trim()) {
      return NextResponse.json({ message: 'Kode akun wajib diisi.' }, { status: 400 })
    }

    if (!input.id) {
      const base = slugify(input.title) || 'garage'
      let id = base
      let counter = 2
      while (accounts.some((account) => account.id === id)) {
        id = `${base}-${counter}`
        counter += 1
      }
      accounts.unshift(normalize({ ...input, id }))
      await saveAccounts(accounts)
      return NextResponse.json({ message: 'Akun baru ditambahkan.' })
    }

    const index = accounts.findIndex((account) => account.id === input.id)
    if (index === -1) {
      return NextResponse.json({ message: 'Akun tidak ditemukan.' }, { status: 404 })
    }

    accounts[index] = normalize(input)
    await saveAccounts(accounts)
    return NextResponse.json({ message: 'Perubahan akun disimpan.' })
  }

  const index = accounts.findIndex((account) => account.id === payload.id)
  if (index === -1) {
    return NextResponse.json({ message: 'Akun tidak ditemukan.' }, { status: 404 })
  }

  if (payload.op === 'delete') {
    const title = accounts[index].title
    accounts.splice(index, 1)
    await saveAccounts(accounts)
    return NextResponse.json({ message: `${title} dihapus.` })
  }

  const nextStatus = accounts[index].status === 'available' ? 'soldout' : 'available'
  accounts[index] = {
    ...accounts[index],
    status: nextStatus,
    statusLabel: statusLabels[nextStatus],
  }
  await saveAccounts(accounts)
  return NextResponse.json({
    message: `${accounts[index].title} jadi ${nextStatus === 'available' ? 'available' : 'sold out'}.`,
  })
}
