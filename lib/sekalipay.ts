import { createHmac, timingSafeEqual } from 'node:crypto'

const gatewayUrl = 'https://sekalipay.com/api/v1/gateway'

type JsonRecord = Record<string, unknown>

export type SekaliPayMethod = {
  code: string
  name: string
}

export type SekaliPayPayment = {
  invoice: string | null
  merchantRefId: string | null
  paymentLink: string
}

export type SekaliPayPaymentStatus = {
  amount: number | null
  currency: string
  invoice: string | null
  merchantRefId: string | null
  status: string
}

export class SekaliPayRequestError extends Error {
  readonly statusCode: number

  constructor(message: string, statusCode: number) {
    super(message)
    this.name = 'SekaliPayRequestError'
    this.statusCode = statusCode
  }
}

export function isSekaliPayEnabled() {
  return process.env.SEKALIPAY_ENABLED === 'true'
}

function getCredentials() {
  const apiKey = process.env.SEKALIPAY_API_KEY?.trim()
  const secretKey = process.env.SEKALIPAY_SECRET_KEY?.trim()

  if (!apiKey || !secretKey) {
    throw new Error('SekaliPay credentials are not configured')
  }

  return { apiKey, secretKey }
}

function signBody(body: string, secretKey: string) {
  return createHmac('sha256', secretKey).update(body, 'utf8').digest('hex')
}

function asRecord(value: unknown): JsonRecord | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonRecord)
    : null
}

function firstString(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return null
}

function unwrapData(value: unknown): JsonRecord | null {
  const root = asRecord(value)
  if (!root) return null
  return asRecord(root.data) ?? root
}

function encodeQueryValue(value: string) {
  return encodeURIComponent(value)
    .replace(/%20/g, '+')
    .replace(/[!'()*~]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)
}

function signEnhancedRequest(
  method: 'GET' | 'POST',
  path: string,
  params: JsonRecord,
  timestamp: string,
  secretKey: string,
) {
  const encodedParams = Object.entries(params)
    .filter(([, value]) => value !== null && value !== undefined)
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${encodeQueryValue(key)}=${encodeQueryValue(String(value))}`)
    .join('&')
  const canonicalPath = `api/v1/gateway${path}`
  const message = `${method}|${canonicalPath}|${encodedParams}|${timestamp}`
  return createHmac('sha256', secretKey).update(message, 'utf8').digest('hex')
}

async function requestGateway(
  path: string,
  method: 'GET' | 'POST',
  rawBody = '',
  params: JsonRecord = {},
) {
  const { apiKey, secretKey } = getCredentials()
  const signatureMode = process.env.SEKALIPAY_SIGNATURE_MODE?.trim().toLowerCase()
  const supportedSignatureModes = ['enhanced', 'enhanced-hmac', 'ip-whitelist', 'raw-body']
  if (signatureMode && !supportedSignatureModes.includes(signatureMode)) {
    throw new Error('SekaliPay signature mode is not supported')
  }
  const enhancedMode = !['ip-whitelist', 'raw-body'].includes(signatureMode ?? '')
  const timestamp = Math.floor(Date.now() / 1000).toString()
  const signature = enhancedMode
    ? signEnhancedRequest(method, path, params, timestamp, secretKey)
    : signBody(rawBody, secretKey)
  const response = await fetch(`${gatewayUrl}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      'X-API-Key': apiKey,
      'X-Signature': signature,
      ...(enhancedMode ? { 'X-Timestamp': timestamp } : {}),
      ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(method === 'POST' ? { body: rawBody } : {}),
    cache: 'no-store',
    signal: AbortSignal.timeout(12_000),
  })

  const responseText = await response.text()
  let payload: unknown = null

  if (responseText) {
    try {
      payload = JSON.parse(responseText)
    } catch {
      throw new SekaliPayRequestError('SekaliPay returned an invalid response', 502)
    }
  }

  if (!response.ok && response.status !== 409) {
    throw new SekaliPayRequestError('SekaliPay rejected the request', response.status)
  }

  if (!payload) {
    throw new SekaliPayRequestError('SekaliPay returned an empty response', 502)
  }

  return payload
}

function readMethods(payload: unknown): unknown[] | null {
  if (Array.isArray(payload)) return payload

  const root = asRecord(payload)
  if (!root) return null
  if (Array.isArray(root.data)) return root.data
  if (Array.isArray(root.payment_methods)) return root.payment_methods
  if (Array.isArray(root.methods)) return root.methods

  const data = asRecord(root.data)
  if (!data) return null
  if (Array.isArray(data.payment_methods)) return data.payment_methods
  if (Array.isArray(data.methods)) return data.methods
  return null
}

export async function getSekaliPayMethods(): Promise<SekaliPayMethod[]> {
  const payload = await requestGateway('/payment-methods', 'GET')
  const values = readMethods(payload)

  if (!values) {
    throw new SekaliPayRequestError('SekaliPay returned an unsupported methods response', 502)
  }

  return values.flatMap((value) => {
    const method = asRecord(value)
    if (!method) return []

    const code = firstString(method.payment_code, method.code)
    const name = firstString(method.name, method.payment_name, method.label, code)
    const active = method.is_active !== false && method.enabled !== false && method.status !== 'inactive'

    if (!code || !name || !active) return []
    return [{ code, name }]
  })
}

export async function createSekaliPayPayment(input: {
  amount: number
  customerEmail: string
  customerName: string
  customerPhone: string
  merchantRefId: string
  paymentCode: string
  returnUrl: string
}): Promise<SekaliPayPayment> {
  const body = {
    merchant_ref_id: input.merchantRefId,
    amount: input.amount,
    payment_code: input.paymentCode,
    customer_name: input.customerName,
    customer_email: input.customerEmail,
    customer_phone: input.customerPhone,
    return_url: input.returnUrl,
  }
  const rawBody = JSON.stringify(body)
  const payload = await requestGateway('/payment', 'POST', rawBody, body)
  const data = unwrapData(payload)

  if (!data) {
    throw new SekaliPayRequestError('SekaliPay returned an unsupported payment response', 502)
  }

  const paymentLink = firstString(data.payment_link, data.payment_url, data.checkout_url)
  const invoice = firstString(data.invoice, data.invoice_number, data.invoice_id)
  const merchantRefId = firstString(data.merchant_ref_id)

  if (!paymentLink) {
    throw new SekaliPayRequestError('SekaliPay did not return a payment link', 502)
  }

  let parsedLink: URL
  try {
    parsedLink = new URL(paymentLink)
  } catch {
    throw new SekaliPayRequestError('SekaliPay returned an invalid payment link', 502)
  }

  if (parsedLink.protocol !== 'https:') {
    throw new SekaliPayRequestError('SekaliPay returned an insecure payment link', 502)
  }

  return { invoice, merchantRefId, paymentLink: parsedLink.toString() }
}

export async function getSekaliPayPaymentStatus(
  merchantRefId: string,
): Promise<SekaliPayPaymentStatus> {
  const payload = await requestGateway(
    `/payment/${encodeURIComponent(merchantRefId)}`,
    'GET',
    '',
    { merchant_ref_id: merchantRefId },
  )
  const data = unwrapData(payload)

  if (!data) {
    throw new SekaliPayRequestError('SekaliPay returned an unsupported status response', 502)
  }

  const rawAmount = data.amount ?? data.paid_amount ?? data.total_amount
  const amount = rawAmount === undefined || rawAmount === null ? null : Number(rawAmount)
  const status = firstString(data.status, data.payment_status, data.transaction_status)

  if (!status || (amount !== null && !Number.isSafeInteger(amount))) {
    throw new SekaliPayRequestError('SekaliPay returned incomplete payment status', 502)
  }

  return {
    amount,
    currency: (firstString(data.currency) ?? 'IDR').toUpperCase(),
    invoice: firstString(data.invoice, data.invoice_number, data.invoice_id),
    merchantRefId: firstString(data.merchant_ref_id),
    status: status.toLowerCase(),
  }
}

export function isSekaliPayPaidStatus(status: string) {
  return ['paid', 'success', 'successful', 'settled', 'settlement', 'completed'].includes(
    status.toLowerCase(),
  )
}

export function getSekaliPayTerminalStatus(status: string): 'failed' | 'expired' | null {
  const normalized = status.toLowerCase()
  if (['expired', 'timeout'].includes(normalized)) return 'expired'
  if (['failed', 'failure', 'cancelled', 'canceled', 'rejected'].includes(normalized)) return 'failed'
  return null
}

export function readWebhookEvent(rawBody: string) {
  const value: unknown = JSON.parse(rawBody)
  const root = asRecord(value)
  const data = (root && asRecord(root.data)) ?? root

  if (!data) throw new Error('Invalid webhook payload')

  return {
    amount: data.amount === undefined || data.amount === null ? null : Number(data.amount),
    invoice: firstString(data.invoice, data.invoice_number, data.invoice_id),
    merchantRefId: firstString(data.merchant_ref_id),
    status: firstString(data.status, data.payment_status, data.transaction_status)?.toLowerCase() ?? '',
  }
}

export function verifySekaliPayWebhook(rawBody: string, receivedSignature: string | null) {
  if (!receivedSignature) return false

  const { secretKey } = getCredentials()
  const normalizedSignature = receivedSignature.trim().replace(/^sha256=/i, '').toLowerCase()
  if (!/^[a-f0-9]{64}$/.test(normalizedSignature)) return false

  const expected = Buffer.from(signBody(rawBody, secretKey), 'hex')
  const received = Buffer.from(normalizedSignature, 'hex')

  return expected.length === received.length && timingSafeEqual(expected, received)
}
