import NexaStorefront from '@/components/nexa-storefront'
import { getAccounts } from '@/lib/nexa-accounts'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const accounts = await getAccounts()

  return <NexaStorefront accounts={accounts} />
}
