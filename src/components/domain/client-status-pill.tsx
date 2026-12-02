/** Client status pill (journey colour + dot + word): the Clients pages and the Booking card on leads and properties. */
import { useTranslation } from 'react-i18next'
import { DotBadge } from '@/components/shared/badges'
import type { Client } from '@/domain/types'
import { TONE, stageTone, type ToneClasses } from '@/lib/tones'

export const CLIENT_STATUS_TONE: Record<Client['status'], ToneClasses> = {
  booked: stageTone.booked,
  agreement: stageTone.negotiation,
  loanProcessing: TONE.warning,
  registered: TONE.info,
  converted: stageTone.converted,
  cancelled: stageTone.lost,
}

export function ClientStatusPill({ status, className }: { status: Client['status']; className?: string }) {
  const { t } = useTranslation('clients')
  return <DotBadge classes={CLIENT_STATUS_TONE[status]} className={className}>{t(`status.${status}`)}</DotBadge>
}
