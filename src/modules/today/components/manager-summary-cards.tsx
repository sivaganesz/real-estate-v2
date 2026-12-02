/**
 * The bottom row of the Manager Today: the team target this month (bookings and booked value against target, with
 * the latest bookings), the funnel (stages reached, click a stage to open it on the pipeline, and the weakest step),
 * and the inventory selling pace by city with the top lead sources. All from the data the manager can see.
 */
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { paths } from '@/app/paths'
import { FunnelChart } from '@/components/shared/charts/funnel-chart'
import type { DB, Lead } from '@/domain/types'
import { fmtDate, inrShort } from '@/lib/format'
import type { ManagerToday } from '@/services/queries/today'
import { cityPace, latestBookings, topSources } from '../lib/manager-summary'
import { SummaryCard } from './today-layout'

export function TeamTargetCard({ data, leads, db }: { data: ManagerToday; leads: Lead[]; db: DB }) {
  const { t, i18n } = useTranslation('today')
  const b = data.targets.bookings
  const r = data.targets.revenue
  const latest = latestBookings(leads)
  return (
    <SummaryCard eyebrow={t('v2.target.eyebrow')} link={{ to: paths.reports('team'), label: t('v2.target.report') }} testId="team-targets">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-muted/50 px-3 py-3 text-center">
          <p className="text-2xl font-[650] tabular-nums">{b.done} / {b.target}</p>
          <p className="text-meta text-muted-foreground">{t('manager.targets.bookings')}</p>
        </div>
        <div className="rounded-xl bg-muted/50 px-3 py-3 text-center">
          <p className="text-2xl font-[650] tabular-nums">{inrShort(r.done)}</p>
          <p className="truncate text-meta text-muted-foreground">{t('manager.targets.revenueOf', { target: inrShort(r.target) })}</p>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-micro font-semibold tracking-[0.04em] text-muted-foreground uppercase [:lang(ta)_&]:normal-case [:lang(ta)_&]:tracking-normal">{t('v2.target.latest')}</p>
        {latest.length === 0 ? <p className="text-sm text-muted-foreground">{t('v2.target.noBookings')}</p> : latest.map((l) => {
          const prop = db.properties.find((p) => p.id === l.deal?.propertyId)
          const owner = db.users.find((u) => u.id === l.ownerId)
          return (
            <Link key={l.id} to={paths.lead(l.id)} className="flex items-center justify-between gap-2 rounded-lg bg-success-soft/50 px-3 py-2 hover:bg-success-soft">
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{l.name}{prop ? ` · ${prop.title}` : ''}</span>
                <span className="block truncate text-meta text-muted-foreground">{[owner?.name, fmtDate(l.deal!.bookedAt!, i18n.language)].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="shrink-0 text-meta font-semibold text-success tabular-nums">{inrShort(l.deal?.value ?? 0)}</span>
            </Link>
          )
        })}
      </div>
    </SummaryCard>
  )
}

export function FunnelCard({ data }: { data: ManagerToday }) {
  const { t } = useTranslation(['today', 'catalogue'])
  const navigate = useNavigate()
  const steps = data.funnel.filter((f) => f.stage !== 'converted')
  // the step that loses the most leads (ignoring steps nobody reached)
  const weakest = steps.slice(0, -1).filter((s) => s.reached > 0).sort((a, b) => b.dropOffPct - a.dropOffPct)[0]
  const next = weakest ? steps[steps.indexOf(weakest) + 1] : undefined
  return (
    <SummaryCard eyebrow={t('v2.funnel.eyebrow')} link={{ to: paths.reports('pipeline'), label: t('v2.funnel.report') }} testId="today-funnel">
      <FunnelChart
        label={t('manager.targets.funnel')}
        steps={steps.map((f, i, all) => ({ stage: f.stage, count: f.reached, dropOffPct: i > 0 ? all[i - 1].dropOffPct : undefined }))}
        onStageClick={(stage) => navigate(paths.pipeline({ stage }))}
      />
      {weakest && next && weakest.dropOffPct > 0 && (
        <p className="mt-auto rounded-lg bg-warning-soft px-3 py-2 text-meta text-foreground">
          {t('v2.funnel.weakest', { from: t(`catalogue:stageShort.${weakest.stage}`), to: t(`catalogue:stageShort.${next.stage}`), pct: weakest.dropOffPct })}
        </p>
      )}
    </SummaryCard>
  )
}

export function SellingPaceCard({ db, leads, now }: { db: DB; leads: Lead[]; now: Date }) {
  const { t } = useTranslation(['today', 'catalogue'])
  const rows = cityPace(db.properties, db.leads, now).slice(0, 4)
  const sources = topSources(leads)
  return (
    <SummaryCard eyebrow={t('v2.pace.eyebrow')} link={{ to: paths.properties(), label: t('v2.pace.properties') }} testId="today-pace">
      <ul className="flex flex-col gap-3">
        {rows.map((r) => (
          <li key={r.city} className="flex flex-col gap-1">
            <p className="flex items-baseline justify-between gap-2 text-sm">
              <span className="truncate font-semibold">{r.city}</span>
              <span className={r.perMonth ? 'shrink-0 text-meta font-medium text-success' : 'shrink-0 text-meta font-medium text-danger'}>{r.perMonth ? t('v2.pace.perMonth', { n: r.perMonth }) : t('v2.pace.noSales')}</span>
            </p>
            <span className="h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${r.units ? (r.sold / r.units) * 100 : 0}%` }} /></span>
            <p className="text-meta text-muted-foreground">{t('v2.pace.units', { sold: r.sold, units: r.units, available: r.available })}</p>
          </li>
        ))}
      </ul>
      {sources.length > 0 && (
        <p className="mt-auto border-t pt-3 text-meta text-muted-foreground">
          {t('v2.pace.sources')} {sources.map((s) => `${t(`catalogue:source.${s.source}`)} (${s.count})`).join(' · ')}
        </p>
      )}
    </SummaryCard>
  )
}
