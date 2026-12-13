export type Account = {
  id: string
  title: string
  code: string
  rarity: 'legendary' | 'elite' | 'budget'
  rarityLabel: string
  price: number
  level: number
  cash: string
  cars: number
  collection: string
  status: 'available' | 'soldout'
  statusLabel: string
  image: string
  description: string
  tags: string[]
}

export function formatIdr(price: number) {
  return `Rp ${new Intl.NumberFormat('id-ID').format(price)}`
}
