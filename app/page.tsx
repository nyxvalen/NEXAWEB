import NexaStorefront from '@/components/nexa-storefront'
import { getGarageAccounts } from '@/lib/cms'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const accounts = await getGarageAccounts()
  return <NexaStorefront accounts={accounts} />
}
