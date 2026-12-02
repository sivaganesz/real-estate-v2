/**
 * How many open leads (that the current user can see) fit a property, linked to Matching for that property.
 * `count` is null when the property is not offered in matching (booked, sold, or not a live listing).
 */
import { Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { paths } from '@/app/paths'
import type { Property } from '@/domain/types'
import { cn } from '@/lib/utils'

export function MatchCount({ property: p, count, variant }: { property: Property; count: number | null; variant: 'cell' | 'inline' }) {
  const { t } = useTranslation('properties')
  if (count === null) {
    if (variant === 'inline') return null
    return <span className="text-muted-foreground" title={t('list.matchesNone')}>–</span>
  }
  const full = t('list.matches', { count })
  const body = (
    <>
      <Users className={cn('shrink-0', variant === 'inline' ? 'size-3.5' : 'size-4')} aria-hidden="true" />
      <span className="tabular-nums">{variant === 'inline' ? t('list.matchesShort', { count }) : count}</span>
    </>
  )
  const base = variant === 'inline'
    ? 'inline-flex items-center gap-1 rounded-sm text-meta font-medium'
    : 'inline-flex items-center justify-end gap-1.5 font-medium'
  if (count === 0) {
    return <span className={cn(base, 'text-muted-foreground')} title={full} aria-label={full} data-testid="property-match-count">{body}</span>
  }
  return (
    <Link
      to={paths.matching({ property: p.id })} onClick={(e) => e.stopPropagation()} title={full}
      aria-label={t('list.matchesOpen', { count, title: p.title })} data-testid="property-match-count"
      className={cn(base, 'text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none')}
    >
      {body}
    </Link>
  )
}
