import { randomBytes } from 'node:crypto'
import { ensureOrdersSchema, sql } from '@/lib/db'
import { orderStatuses, type OrderStatus } from '@/lib/order-status'
import type { Account } from '@/lib/nexa-types'

export type OrderMethod = 'transfer' | 'qris'

export type OrderBuyer = {
  name: string
  whatsapp: string
  email: string
  gameId: string
  note: string
}

export type Order = {
  id: string
  accountId: string
  accountTitle: string
  accountCode: string
  price: number
  buyer: OrderBuyer
  method: OrderMethod
  status: OrderStatus
  createdAt: string
}

type OrderRow = {
  id: string
  account_id: string
  account_title: string
  account_code: string
  price: number
  buyer: OrderBuyer
  method: string
  status: string
  created_at: string | Date
}

function toOrder(row: OrderRow): Order {
  return {
    id: row.id,
    accountId: row.account_id,
    accountTitle: row.account_title,
    accountCode: row.account_code,
    price: Number(row.price),
    buyer: row.buyer,
    method: row.method === 'qris' ? 'qris' : 'transfer',
    status: orderStatuses.includes(row.status as OrderStatus) ? (row.status as OrderStatus) : 'pending',
    createdAt: new Date(row.created_at).toISOString(),
  }
}

export async function createOrder(input: {
  account: Account
  buyer: OrderBuyer
  method: OrderMethod
}): Promise<{ order: Order; token: string }> {
  await ensureOrdersSchema()
  const db = sql()
  const suffix = input.account.code.replace(/^NX-/, '') || '000'
  const token = randomBytes(32).toString('hex')

  let id = ''
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = `NX-${suffix}-${Math.floor(10000 + Math.random() * 90000)}`
    const existing = await db`select 1 from orders where id = ${candidate} limit 1`
    if (existing.length === 0) {
      id = candidate
      break
    }
  }
  if (!id) throw new Error('Gagal membuat nomor pesanan. Coba lagi.')

  const buyer = JSON.stringify(input.buyer)
  const method = input.method === 'qris' ? 'qris' : 'transfer'
  const rows = (await db`
    insert into orders (id, access_token, account_id, account_title, account_code, price, buyer, method, status)
    values (${id}, ${token}, ${input.account.id}, ${input.account.title}, ${input.account.code}, ${input.account.price}, ${buyer}::jsonb, ${method}, 'pending')
    returning id, account_id, account_title, account_code, price, buyer, method, status, created_at
  `) as unknown as OrderRow[]

  return { order: toOrder(rows[0]), token }
}

export async function getOrderForBuyer(id: string, token: string): Promise<Order | null> {
  if (!token) return null
  await ensureOrdersSchema()

  const rows = (await sql()`
    select id, account_id, account_title, account_code, price, buyer, method, status, created_at
    from orders
    where id = ${id} and access_token = ${token}
    limit 1
  `) as unknown as OrderRow[]

  return rows.length > 0 ? toOrder(rows[0]) : null
}

export async function listOrders(limit = 100): Promise<Order[]> {
  await ensureOrdersSchema()

  const rows = (await sql()`
    select id, account_id, account_title, account_code, price, buyer, method, status, created_at
    from orders
    order by created_at desc
    limit ${limit}
  `) as unknown as OrderRow[]

  return rows.map(toOrder)
}

export async function setOrderStatus(id: string, status: OrderStatus): Promise<Order | null> {
  await ensureOrdersSchema()

  const rows = (await sql()`
    update orders
    set status = ${status}
    where id = ${id}
    returning id, account_id, account_title, account_code, price, buyer, method, status, created_at
  `) as unknown as OrderRow[]

  return rows.length > 0 ? toOrder(rows[0]) : null
}
