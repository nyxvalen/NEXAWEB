import { neon } from '@neondatabase/serverless'

let schemaReady: Promise<void> | null = null

export function hasDatabase() {
  return Boolean(process.env.DATABASE_URL)
}

function databaseUrl() {
  const url = process.env.DATABASE_URL
  if (!url) {
    throw new Error('DATABASE_URL belum diset. Simpan connection string Neon sebagai secret DATABASE_URL.')
  }
  return url
}

export function sql() {
  return neon(databaseUrl())
}

export async function ensureOrdersSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const db = sql()
      await db`
        create table if not exists orders (
          id text primary key,
          access_token text not null,
          account_id text not null,
          account_title text not null,
          account_code text not null,
          price integer not null,
          buyer jsonb not null,
          method text not null,
          status text not null default 'pending',
          created_at timestamptz not null default now()
        )
      `
      await db`create index if not exists orders_account_idx on orders (account_id)`
    })().catch((error) => {
      schemaReady = null
      throw error
    })
  }

  return schemaReady
}
