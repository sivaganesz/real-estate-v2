/**
 * The Admin Today pieces of the owner's design that the old page did not have: the pipeline value card with the
 * conversion ring and the four alert tiles, a compact KPI tile, the inventory card (status split, unpublished drafts,
 * selling pace by city) and the latest system changes (user and settings activity). All from the real data.
 */
import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { paths } from '@/app/paths'
import { ProgressRing } from '@/components/shared/progress-ring'
import type { DB } from '@/domain/types'
import { fmtDate, inrShort } from '@/lib/format'
import { propertyStatusTone } from '@/lib/tones'
import { cn } from '@/lib/utils'
import type { AdminToday } from '@/services/queries/today'
import { cityPace } from '../lib/manager-summary'

export type AlertTile = { key: string; label: string; value: number; icon: LucideIcon; danger?: boolean; onClick: () => void }

/** Open pipeline value with its change, the conversion ring, and the four alert tiles under it. */
export function PipelineValueCard({ data, tiles }: { data: AdminToday; tiles: AlertTile[] }) {
  const { t } = useTranslation('today')
  const d = data.deltas.pipeline
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Link to={paths.pipeline()} className="flex items-center gap-4 rounded-2xl border bg-card p-5 shadow-card transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" data-testid="admin-pipeline-value">
        <span className="min-w-0 flex-1">
          <span className="block text-meta font-semibold tracking-[0.04em] text-muted-foreground uppercase [:lang(ta)_&]:normal-case">{t('admin.kpi.pipeline')}</span>
          <span className="mt-1 block truncate text-[2rem] leading-tight font-[650] tabular-nums">{inrShort(data.kpis.pipelineValue)}</span>
          {d != null && <span className={cn('mt-1 inline-block rounded-full px-2 py-0.5 text-meta font-medium tabular-nums', d >= 0 ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>{d >= 0 ? '+' : ''}{d}% {t('admin.kpi.vs4Weeks')}</span>}
        </span>
        <ProgressRing value={data.kpis.conversionPct} size={84} tone="primary" label={t('admin.kpi.conversion')}>
          <span className="flex flex-col items-center leading-none"><span className="text-lg font-[650] tabular-nums">{data.kpis.conversionPct}%</span><span className="text-micro text-muted-foreground">{t('v2.admin.conv')}</span></span>
        </ProgressRing>
      </Link>
      <ul className="grid grid-cols-2 gap-3">
        {tiles.map((s) => (
          <li key={s.key}>
            <button type="button" onClick={s.onClick} className="flex w-full items-start justify-between gap-2 rounded-xl border bg-card px-4 py-3 text-left shadow-card transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
              <span className="min-w-0">
                <span className={cn('block text-xl font-[650] tabular-nums', s.danger && s.value > 0 && 'text-danger')}>{s.value}</span>
                <span className="block truncate text-meta text-muted-foreground">{s.label}</span>
              </span>
              <s.icon className={cn('mt-1 size-4 shrink-0', s.danger && s.value > 0 ? 'text-danger' : 'text-primary')} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** A compact KPI: label, value and a small change chip (or a side note). */
export function MiniKpi({ label, value, delta, note, to }: { label: string; value: ReactNode; delta?: { text: string; up: boolean | null }; note?: ReactNode; to?: string }) {
  const body = (
    <>
      <span className="block truncate text-meta font-semibold tracking-[0.04em] text-muted-foreground uppercase [:lang(ta)_&]:normal-case">{label}</span>
      <span className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-[1.75rem] leading-none font-[650] tabular-nums">{value}</span>
        {delta && <span className={cn('rounded-full px-2 py-0.5 text-micro font-medium tabular-nums', delta.up === null ? 'bg-muted text-muted-foreground' : delta.up ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>{delta.text}</span>}
        {note && <span className="text-meta text-muted-foreground">{note}</span>}
      </span>
    </>
  )
  const cls = 'block h-full rounded-xl border bg-card px-4 py-3.5 shadow-card'
  return to
    ? <Link to={to} className={cn(cls, 'transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none')}>{body}</Link>
    : <div className={cls}>{body}</div>
}

/** Inventory by status as one bar with its legend, unpublished drafts, and the selling pace by city. */
export function InventoryCard({ data, db, now }: { data: AdminToday; db: DB; now: Date }) {
  const { t } = useTranslation(['today', 'catalogue'])
  const inv = data.inventory
  const total = inv.reduce((n, s) => n + s.count, 0)
  const drafts = db.properties.filter((p) => p.listing === 'draft').length
  const cities = cityPace(db.properties, db.leads, now).slice(0, 3)
  return (
    <section className="flex min-w-0 flex-col gap-4 rounded-lg border bg-card p-4 shadow-card md:p-5" data-testid="admin-inventory">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">{t('v2.admin.inventory')}</h2>
          <p className="text-meta text-muted-foreground">{t('v2.admin.inventorySub', { total, available: data.kpis.availableInventory })}</p>
        </div>
        <Link to={paths.properties()} className="inline-flex shrink-0 items-center gap-1 text-meta font-medium text-primary hover:underline">{t('v2.pace.properties')}<ArrowRight className="size-3.5" aria-hidden="true" /></Link>
      </header>
      <Link to={paths.properties()} className="flex flex-col gap-2 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" data-testid="kpi-inventory">
        <span role="img" aria-label={inv.map((s) => `${t(`catalogue:propertyStatus.${s.status}`)} ${s.count}`).join(', ')} className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted">
          {inv.filter((s) => s.count > 0).map((s) => <span key={s.status} className={propertyStatusTone[s.status].solid} style={{ width: `${total ? (s.count / total) * 100 : 0}%` }} />)}
        </span>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-meta text-muted-foreground">
          {inv.map((s) => <li key={s.status} className="flex items-center gap-1.5"><span aria-hidden="true" className={cn('size-1.5 rounded-full', propertyStatusTone[s.status].solid)} />{t(`catalogue:propertyStatus.${s.status}`)} <span className="font-medium text-foreground tabular-nums">{s.count}</span></li>)}
        </ul>
      </Link>
      {drafts > 0 && (
        <Link to={paths.properties({ status: 'draft' })} className="flex items-center justify-between gap-2 rounded-lg bg-warning-soft px-3 py-2 text-meta hover:bg-warning-soft/80">
          <span>{t('v2.admin.drafts', { count: drafts })}</span>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-warning">{t('v2.admin.review')}<ArrowRight className="size-3.5" aria-hidden="true" /></span>
        </Link>
      )}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {cities.map((r) => (
          <li key={r.city} className="flex min-w-0 flex-col gap-1 rounded-lg bg-muted/50 px-3 py-2.5">
            <span className="truncate text-sm font-semibold">{r.city}</span>
            <span className="text-meta text-muted-foreground">{t('v2.admin.soldOf', { sold: r.sold, units: r.units })}</span>
            <span className="h-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${r.units ? (r.sold / r.units) * 100 : 0}%` }} /></span>
            <span className={cn('text-micro font-medium', r.perMonth ? 'text-success' : 'text-danger')}>{r.perMonth ? t('v2.pace.perMonth', { n: r.perMonth }) : t('v2.pace.noSales')}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

const SYSTEM_KINDS = new Set(['user.created', 'user.updated', 'user.deactivated', 'user.activated', 'user.availability', 'settings.changed'])

/** The latest user and settings changes from the activity log (who changed what, and when). */
export function SystemChangesCard({ db }: { db: DB }) {
  const { t, i18n } = useTranslation(['today', 'activity'])
  const rows = db.activities.filter((a) => SYSTEM_KINDS.has(a.kind)).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 4)
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-2xl bg-foreground p-5 text-background shadow-card dark:bg-card dark:text-foreground dark:border" data-testid="admin-system-changes">
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-meta font-semibold tracking-[0.04em] uppercase opacity-80 [:lang(ta)_&]:normal-case">{t('v2.admin.changes')}</h2>
        <Link to={paths.activity()} className="inline-flex items-center gap-1 text-meta font-medium opacity-80 hover:underline hover:opacity-100">{t('v2.admin.log')}<ArrowRight className="size-3.5" aria-hidden="true" /></Link>
      </header>
      {rows.length === 0 ? <p className="text-sm opacity-70">{t('v2.admin.noChanges')}</p> : (
        <ul className="flex flex-col divide-y divide-current/15">
          {rows.map((a) => {
            const actor = a.actorId === 'system' ? t('v2.admin.system') : db.users.find((u) => u.id === a.actorId)?.name ?? ''
            const target = db.users.find((u) => a.refs.some((r) => r.kind === 'user' && r.id === u.id))?.name
            return (
              <li key={a.id} className="flex items-baseline justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0">
                <span className="min-w-0 truncate">{t(`activity:${a.kind}`, a.params)}{target ? `: ${target}` : ''}</span>
                <span className="shrink-0 text-meta opacity-70">{[actor, fmtDate(a.at, i18n.language)].filter(Boolean).join(' · ')}</span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
