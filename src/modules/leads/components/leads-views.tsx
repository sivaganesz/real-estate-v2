/** The Leads card grid. (The "Today design" button shows the Classic view: leads-classic.tsx.) */
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { LeadCard } from '@/components/domain/lead-card'
import { Checkbox } from '@/components/ui/checkbox'
import { LeadActionsMenu } from './lead-actions-menu'
import { LeadMatchCount } from './lead-match-count'
import type { LeadRow } from './use-lead-items'

export function LeadsCards({ rows, selected, onSelectedChange, empty, footer }: {
  rows: LeadRow[]
  selected: ReadonlySet<string>
  onSelectedChange?: (s: Set<string>) => void
  empty: ReactNode
  footer?: ReactNode
}) {
  const { t } = useTranslation('leads')
  if (!rows.length) return <div className="rounded-lg border bg-card shadow-card">{empty}</div>
  return (
    <div className="flex flex-col gap-3">
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4" aria-label={t('list.label')}>
        {rows.map((r) => (
          <li key={r.lead.id} className="relative">
            {onSelectedChange && (
              <Checkbox
                className="absolute top-3 right-14 z-[2] bg-card"
                checked={selected.has(r.lead.id)} aria-label={t('list.select', { name: r.lead.name })}
                onCheckedChange={(v) => { const s = new Set(selected); if (v === true) s.add(r.lead.id); else s.delete(r.lead.id); onSelectedChange(s) }}
              />
            )}
            <LeadCard lead={r.lead} className="h-full" more={<LeadActionsMenu lead={r.lead} />} matches={r.matches !== null ? <LeadMatchCount lead={r.lead} count={r.matches} label /> : undefined} />
          </li>
        ))}
      </ul>
      {footer}
    </div>
  )
}
