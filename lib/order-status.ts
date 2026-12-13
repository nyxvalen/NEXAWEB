export type OrderStatus = 'pending' | 'paid' | 'done'

export const orderStatuses: OrderStatus[] = ['pending', 'paid', 'done']

export const orderStatusLabels: Record<OrderStatus, string> = {
  pending: 'Pending',
  paid: 'Dibayar',
  done: 'Selesai',
}

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && orderStatuses.includes(value as OrderStatus)
}
