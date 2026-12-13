import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error('DATABASE_URL is not configured')
}

type DatabaseGlobal = typeof globalThis & {
  nexaDatabasePool?: Pool
}

const globalForDatabase = globalThis as DatabaseGlobal

export const pool =
  globalForDatabase.nexaDatabasePool ??
  new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
  })

if (process.env.NODE_ENV !== 'production') {
  globalForDatabase.nexaDatabasePool = pool
}

export const db = drizzle(pool, { schema })
