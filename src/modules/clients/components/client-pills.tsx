/** Client status pill (journey colour + dot + word) and the five-step journey bar used in the list and the page. */
import { useTranslation } from 'react-i18next'
import type { Client } from '@/domain/types'
import { CLIENT_STATUS_TONE as STATUS_TONE } from '@/components/domain/client-status-pill'
import { cn } from '@/lib/utils'
import { CLIENT_FLOW, flowStep } from '../lib/client-queries'

export { ClientStatusPill } from '@/components/domain/client-status-pill'

export function JourneyBar({ status, className }: { status: Client['status']; className?: string }) {
  const { t } = useTranslation('clients')
  const step = flowStep(status)
  return (
    <span role="img" aria-label={t('journey.aria', { step: step + 1, total: CLIENT_FLOW.length, status: t(`status.${status}`) })} className={cn('flex gap-0.5', className)}>
      {CLIENT_FLOW.map((s, i) => (
        <span key={s} className={cn('h-1.5 flex-1 rounded-full', status === 'cancelled' ? 'bg-danger/30' : i <= step ? STATUS_TONE[status].solid : 'bg-muted')} />
      ))}
    </span>
  )
}
