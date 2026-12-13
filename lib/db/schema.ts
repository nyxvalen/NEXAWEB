import { sql } from 'drizzle-orm'
import {
  check,
  char,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'

export const nexaOrders = pgTable(
  'nexa_orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    merchantRefId: varchar('merchant_ref_id', { length: 64 }).notNull(),
    requestId: uuid('request_id').notNull(),
    accountId: text('account_id').notNull(),
    amount: integer('amount').notNull(),
    currency: char('currency', { length: 3 }).notNull().default('IDR'),
    customerName: varchar('customer_name', { length: 120 }).notNull(),
    customerEmail: varchar('customer_email', { length: 254 }).notNull(),
    customerPhone: varchar('customer_phone', { length: 24 }).notNull(),
    paymentCode: varchar('payment_code', { length: 80 }).notNull(),
    status: varchar('status', { length: 32 }).notNull().default('creating'),
    invoice: text('invoice'),
    paymentUrl: text('payment_url'),
    providerStatus: text('provider_status'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
  },
  (table) => [
    unique('nexa_orders_merchant_ref_id_key').on(table.merchantRefId),
    unique('nexa_orders_request_id_key').on(table.requestId),
    unique('nexa_orders_invoice_key').on(table.invoice),
    uniqueIndex('nexa_orders_one_active_order_per_account')
      .on(table.accountId)
      .where(sql`${table.status} IN ('creating', 'awaiting_payment', 'payment_unknown', 'paid')`),
    check('nexa_orders_amount_check', sql`${table.amount} > 0`),
    check('nexa_orders_currency_check', sql`${table.currency} = 'IDR'`),
    check(
      'nexa_orders_status_check',
      sql`${table.status} IN ('creating', 'awaiting_payment', 'payment_unknown', 'paid', 'failed', 'expired')`,
    ),
  ],
)

export type NexaOrder = typeof nexaOrders.$inferSelect
