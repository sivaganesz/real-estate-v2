/**
 * How many properties match a lead (lib/matching propertiesForLead: the same list as Matching and the profile card),
 * with a building icon. `count` is null for closed leads, which are not matched. As a link it opens Matching for the
 * lead; inside a clickable row (Classic) it is plain text, since a link may not sit inside a button.
 */
import { Building2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { paths } from '@/app/paths'
import type { Lead } from '@/domain/types'
import { cn } from '@/lib/utils'

export function LeadMatchCount({ lead, count, link = true, label = false, className }: {
  lead: Lead
  count: number | null
  /** Link to Matching (off inside a row that is itself a button). */
  link?: boolean
  /** Show "3 matches" instead of just the number. */
  label?: boolean
  className?: string
}) {
  const { t } = useTranslation('leads')
  if (count === null) return link && !label ? <span className="text-muted-foreground" title={t('matchCount.closed')}>–</span> : null
  const full = t('matchCount.full', { count })
  const body = (
    <>
      <Building2 className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="tabular-nums">{label ? t('matchCount.short', { count }) : count}</span>
    </>
  )
  const base = cn('inline-flex shrink-0 items-center gap-1 text-meta font-medium', className)
  if (!link || count === 0) {
    return <span className={cn(base, count ? 'text-primary' : 'text-muted-foreground')} title={full} aria-label={full} role="img" data-testid="lead-match-count">{body}</span>
  }
  return (
    <Link
      to={paths.matching({ lead: lead.id })} onClick={(e) => e.stopPropagation()} title={full}
      aria-label={t('matchCount.open', { count, name: lead.name })} data-testid="lead-match-count"
      className={cn(base, 'rounded-sm text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none')}
    >
      {body}
    </Link>
  )
}
