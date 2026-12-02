/**
 * Admin Today (owner's design; master prompt §6, ROLE_RESEARCH §5.3). The deep teal greeting hero (brief, Settings /
 * Brief me, stock for sale and this month's bookings) beside the open pipeline value with the conversion ring and the
 * alert tiles; the admin AI command card with the live insights under it; a KPI row; then two columns — the source
 * funnel, team snapshot and inventory in 7; system alerts, AI business insights, import activity and the latest system
 * changes in 5.
 */
import { useMemo, useState, type ReactElement } from 'react'
import {
  AlertTriangle, ArrowUpRight, CopyCheck, FileWarning, Gauge as GaugeIcon, Inbox,
  Lightbulb, Settings, Sparkles, Upload, UserX, Wand2,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { paths } from '@/app/paths'
import { askAssistant } from '@/components/ai/chat-store'
import { DemoAIBadge } from '@/components/ai/demo-ai-badge'
import { EmptyImport, EmptyTasks } from '@/components/illustrations'
import { ToneBadge } from '@/components/shared/badges'
import { BarSeriesChart } from '@/components/shared/charts/bar-chart'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { DataTable, type Column } from '@/components/shared/data-table'
import { EmptyState } from '@/components/shared/empty-state'
import { IconTile } from '@/components/shared/icon-tile'
import { SectionCard } from '@/components/shared/section-card'
import { toastError, toastUndo } from '@/components/shared/undo-toast'
import { UserAvatar } from '@/components/shared/user-avatar'
import { Button } from '@/components/ui/button'
import type { DB, ID } from '@/domain/types'
import { localDay } from '@/lib/dates'
import { usePermission } from '@/hooks/use-permission'
import { firstName, fmtDate, inrShort } from '@/lib/format'
import { TONE } from '@/lib/tones'
import { cn } from '@/lib/utils'
import { assignLeads } from '@/services/assignments'
import type { ExecRow } from '@/services/queries/stats'
import { adminToday, openLeadIdsOf, type AdminToday, type Insight, type InsightLink } from '@/services/queries/today'
import { adminBrief, greetingKey } from '../lib/brief'
import { splitMins } from '../lib/slots'
import { AIQuickCommand } from './ai-quick-command'
import { InventoryCard, MiniKpi, PipelineValueCard, SystemChangesCard } from './admin-summary-cards'
import { HeroButton, TodayCommandCard, TodayHeroCard } from './today-layout'
import { useToday } from './use-today'
import { STICKY_COLUMN, useStickyColumn } from '@/hooks/use-sticky-column'

function insightPath(l: InsightLink): string {
  switch (l.to) {
    case 'reports': return paths.reports(l.tab)
    case 'leads': return paths.leads({ tab: l.tab })
    case 'pipeline': return paths.pipeline({ stalled: l.stalled ? '1' : undefined })
    case 'properties': return paths.properties({ q: l.locality })
    case 'import': return paths.importHistory()
    case 'lead': return paths.lead(l.id)
    case 'team': return paths.team()
  }
}

export function AdminView() {
  const { t } = useTranslation('today')
  const { data, db, user, now } = useToday(adminToday)
  const navigate = useNavigate()
  const [confirm, setConfirm] = useState<{ ids: ID[]; title: string } | null>(null)
  // the two columns end at different heights: the shorter follows the scroll (lg up)
  const colLeft = useStickyColumn()
  const colRight = useStickyColumn()
  const a = data.alerts
  const alertCount = (a.unassigned ? 1 : 0) + (a.duplicates.length ? 1 : 0) + (a.deactivatedOwners.length ? 1 : 0) + (a.incompleteProperties.length || a.missingLeadData.length ? 1 : 0)
  const brief = adminBrief({ newLeads: data.kpis.newLeadsToday, visits: data.kpis.visitsToday, bookings: data.kpis.bookingsThisMonth, pipeline: inrShort(data.kpis.pipelineValue), alerts: alertCount })
  // the hero's two boxes: what is for sale now, and what was booked this month
  const stock = useMemo(() => {
    const avail = db.properties.filter((p) => p.listing === 'live' && p.status === 'available')
    return { value: avail.reduce((n, p) => n + p.price, 0), units: avail.length }
  }, [db.properties])
  const booked = useMemo(() => {
    const month = localDay(now).slice(0, 7)
    const list = db.leads.filter((l) => l.deal?.bookedAt && localDay(l.deal.bookedAt).slice(0, 7) === month)
    return { value: list.reduce((n, l) => n + (l.deal?.value ?? 0), 0), count: list.length }
  }, [db.leads, now])
  const people = useMemo(() => {
    const active = db.users.filter((u) => u.status === 'active')
    const by = (r: string) => active.filter((u) => u.role === r).length
    return { active: active.length, total: db.users.length, admin: by('admin'), manager: by('manager'), exec: by('executive') }
  }, [db.users])
  const dlt = (v: number | null | undefined, unit: string, caption: string) => (v == null ? undefined : { text: `${v > 0 ? '+' : ''}${v}${unit} ${caption}`, up: v === 0 ? null : v > 0 })
  const suggestions = [
    { label: t('assistant.chips.business'), command: 'Business summary for today' },
    { label: t('assistant.chips.lostBudget'), command: 'How many leads did we lose to budget mismatch this month?' },
    { label: t('assistant.chips.unsold'), command: 'Which project has most unsold inventory?' },
    { label: t('assistant.chips.duplicates'), command: 'Find duplicate leads' },
  ]
  const redistribute = (ids: ID[]) => {
    try {
      const { result, undoToken } = assignLeads(ids, 'auto')
      toastUndo(t('toast.autoAssigned', { count: result.filter((r) => r.to).length }), undoToken)
    } catch (e) {
      toastError(e)
    }
  }
  return (
    <div className="flex flex-col gap-6" data-testid="today-admin">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <TodayHeroCard
          className="lg:col-span-7"
          now={now} role={t('v2.role.admin')} greeting={t(`greeting.${greetingKey(now)}`, { name: firstName(user.name) })}
          brief={brief.map((p, i) => <span key={p.key}>{i > 0 && ' '}{t(p.key, p.params)}</span>)}
          actions={<>
            <HeroButton icon={Settings} to={paths.settings()} testId="today-settings">{t('v2.hero.settings')}</HeroButton>
            <HeroButton icon={Sparkles} accent onClick={() => askAssistant('Business summary for today')} testId="today-brief-me">{t('v2.hero.briefMe')}</HeroButton>
          </>}
          footer={
            <div className="mt-auto grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Link to={paths.properties({ status: 'available' })} className="rounded-xl border border-hero-foreground/15 bg-hero-raised/60 px-4 py-3 transition-colors hover:bg-hero-raised focus-visible:ring-2 focus-visible:ring-hero-accent focus-visible:outline-none">
                <span className="block text-meta font-medium text-hero-muted">{t('v2.admin.stock')}</span>
                <span className="block truncate text-lg font-semibold tabular-nums">{inrShort(stock.value)} · {t('v2.admin.units', { count: stock.units })}</span>
              </Link>
              <Link to={paths.reports('overview')} className="rounded-xl border border-hero-foreground/15 bg-hero-raised/60 px-4 py-3 transition-colors hover:bg-hero-raised focus-visible:ring-2 focus-visible:ring-hero-accent focus-visible:outline-none">
                <span className="block text-meta font-medium text-hero-muted">{t('v2.admin.bookedMonth')}</span>
                <span className="block truncate text-lg font-semibold tabular-nums">{booked.count ? `${inrShort(booked.value)} · ${t('v2.admin.bookings', { count: booked.count })}` : t('v2.admin.noBookings')}</span>
              </Link>
            </div>
          }
        />
        <div className="lg:col-span-5">
          <PipelineValueCard data={data} tiles={[
            { key: 'alerts', label: t('admin.stats.alerts'), value: alertCount, icon: AlertTriangle, danger: true, onClick: () => document.getElementById('today-alerts')?.scrollIntoView({ behavior: 'smooth' }) },
            { key: 'unassigned', label: t('admin.stats.unassigned'), value: a.unassigned, icon: Inbox, onClick: () => navigate(paths.leads({ tab: 'unassigned' })) },
            { key: 'imports', label: t('admin.stats.imports'), value: data.importTotals.imported, icon: Upload, onClick: () => navigate(paths.importHistory()) },
            { key: 'drafts', label: t('admin.stats.drafts'), value: a.openDrafts, icon: FileWarning, onClick: () => navigate(paths.drafts()) },
          ]} />
        </div>
      </div>

      <TodayCommandCard
        title={t('v2.command.adminTitle')} body={t('v2.command.adminBody')}
        footer={data.insights.length > 0 && (
          <ul className="grid grid-cols-1 gap-2 border-t pt-4 sm:grid-cols-2 xl:grid-cols-4">
            {data.insights.slice(0, 4).map((ins) => (
              <li key={ins.key}>
                <Link to={insightPath(ins.link)} className="flex h-full items-start justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2.5 text-meta hover:bg-muted">
                  <span className="min-w-0"><InsightText insight={ins} /></span>
                  <ArrowUpRight className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      >
        <AIQuickCommand bare suggestions={suggestions} placeholder={t('v2.command.adminPlaceholder')} />
      </TodayCommandCard>

      <section aria-label={t('admin.kpis')} className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-5" data-testid="admin-kpis">
        <MiniKpi label={t('admin.kpi.newLeads')} value={data.kpis.newLeadsToday} delta={dlt(data.deltas.newLeads, '', t('v2.admin.vsYesterday'))} to={paths.leads()} />
        <MiniKpi label={t('admin.kpi.visits')} value={data.kpis.visitsToday} delta={dlt(data.deltas.visits, '', t('v2.admin.vsYesterday'))} to={paths.appointments({ view: 'day' })} />
        <MiniKpi label={t('admin.kpi.bookings')} value={data.kpis.bookingsThisMonth} delta={dlt(data.deltas.bookings, '%', t('v2.admin.vsLastMonth'))} to={paths.reports('overview')} />
        <MiniKpi label={t('admin.kpi.conversion')} value={`${data.kpis.conversionPct}%`} delta={dlt(data.deltas.conversion, ` ${t('admin.kpi.pts')}`, t('v2.admin.vsLastMonth'))} to={paths.reports('pipeline')} />
        <MiniKpi label={t('v2.admin.people')} value={`${people.active} / ${people.total}`} note={t('v2.admin.peopleSplit', { admin: people.admin, manager: people.manager, exec: people.exec })} to={paths.team()} />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div ref={colLeft.ref} style={colLeft.style} className={cn('flex min-w-0 flex-col gap-6 lg:col-span-7', STICKY_COLUMN.lg)}>
          <SourceFunnel data={data} />
          <TeamSnapshot rows={data.team} db={db} />
          <InventoryCard data={data} db={db} now={now} />
        </div>
        <div ref={colRight.ref} style={colRight.style} className={cn('flex min-w-0 flex-col gap-6 lg:col-span-5', STICKY_COLUMN.lg)}>
          <AlertsCard data={data} db={db} onAutoAssign={() => setConfirm({ ids: a.unassignedIds, title: t('admin.alerts.autoTitle', { count: a.unassignedIds.length }) })}
            onRedistribute={(userId, name) => setConfirm({ ids: openLeadIdsOf(db, userId), title: t('admin.alerts.redistributeTitle', { name }) })} />
          <InsightsCard insights={data.insights} />
          <ImportActivity data={data} db={db} />
          <SystemChangesCard db={db} />
        </div>
      </div>
      {confirm && (
        <ConfirmDialog open onOpenChange={(o) => { if (!o) setConfirm(null) }} title={confirm.title} description={t('admin.alerts.confirmBody')}
          confirmLabel={t('admin.alerts.confirm', { count: confirm.ids.length })} onConfirm={() => { redistribute(confirm.ids); setConfirm(null) }} />
      )}
    </div>
  )
}

/** One insight sentence with its translated params (sources, reasons) and ₹ values. */
function InsightText({ insight, short }: { insight: Insight; short?: boolean }) {
  const { t } = useTranslation(['today', 'catalogue'])
  const params: Record<string, string | number> = { ...insight.params }
  if (typeof params.value === 'number') params.value = inrShort(params.value)
  for (const [k, key] of Object.entries(insight.tParams ?? {})) params[k] = t(key)
  return <>{t(`today:insight.${short ? 'short.' : ''}${insight.key}`, params)}</>
}

function SourceFunnel({ data }: { data: AdminToday }) {
  const { t } = useTranslation(['today', 'catalogue'])
  const navigate = useNavigate()
  const rows = [...data.sources].sort((a, b) => b.count - a.count).slice(0, 7).map((s) => ({ key: s.source, label: t(`catalogue:source.${s.source}`), leads: s.count, visited: s.visited, booked: s.booked }))
  return (
    <SectionCard title={t('today:admin.sources.title')} description={t('today:admin.sources.subtitle')} data-testid="admin-sources"
      action={<Button asChild size="sm" variant="ghost"><Link to={paths.reports('sources')}>{t('today:admin.sources.report')}<ArrowUpRight /></Link></Button>}
    >
      <BarSeriesChart
        data={rows} xKey="label" horizontal height={Math.max(200, rows.length * 38)} label={t('today:admin.sources.title')}
        series={[{ key: 'leads', label: t('today:admin.sources.leads') }, { key: 'visited', label: t('today:admin.sources.visited') }, { key: 'booked', label: t('today:admin.sources.booked') }]}
        onBarClick={(r) => navigate(paths.leads({ source: r.key }))}
      />
    </SectionCard>
  )
}

function TeamSnapshot({ rows, db }: { rows: ExecRow[]; db: DB }) {
  const { t } = useTranslation(['today', 'common'])
  const navigate = useNavigate()
  const { can } = usePermission()
  const list = rows.filter((r) => r.user.status === 'active' || r.openLeads > 0)
  const cols: Column<ExecRow>[] = [
    { key: 'name', header: t('today:admin.team.exec'), cell: (r) => (
      <span className="flex items-center gap-2">
        <UserAvatar name={r.user.name} size="xs" availability={r.user.status === 'active' ? r.user.availability : undefined} />
        <span className="truncate font-medium">{r.user.name}</span>
        {r.user.status === 'deactivated' && <ToneBadge tone="danger">{t('today:manager.team.deactivated')}</ToneBadge>}
      </span>
    ) },
    { key: 'open', header: t('today:admin.team.open'), align: 'right', cell: (r) => r.openLeads },
    { key: 'calls', header: t('today:admin.team.calls'), align: 'right', hideBelow: 'md', cell: (r) => r.callsToday },
    { key: 'visits', header: t('today:admin.team.visits'), align: 'right', hideBelow: 'md', cell: (r) => r.visitsToday },
    { key: 'overdue', header: t('today:admin.team.overdue'), align: 'right', cell: (r) => <span className={cn(r.overdue && 'font-semibold text-danger')}>{r.overdue}</span> },
    { key: 'conv', header: t('today:admin.team.conversion'), align: 'right', hideBelow: '2xl', cell: (r) => `${r.conversionPct}%` },
  ]
  return (
    <SectionCard title={t('today:admin.team.title')} description={t('today:admin.team.subtitle', { count: db.leads.filter((l) => l.ownerId === null).length })} data-testid="admin-team" bodyClassName="p-0 md:p-0 pt-0 md:pt-0"
      action={can('team.view') ? <Button asChild size="sm" variant="ghost"><Link to={paths.team()}>{t('today:manager.team.view')}<ArrowUpRight /></Link></Button> : undefined}
    >
      <div className="px-4 pb-4 md:px-5 md:pb-5">
        <DataTable rows={list} columns={cols} rowKey={(r) => r.user.id} label={t('today:admin.team.title')} density="compact"
          onRowClick={can('team.view') ? (r) => navigate(paths.teamMember(r.user.id)) : undefined} />
      </div>
    </SectionCard>
  )
}

function AlertsCard({ data, db, onAutoAssign, onRedistribute }: { data: AdminToday; db: DB; onAutoAssign: () => void; onRedistribute: (userId: ID, name: string) => void }) {
  const { t } = useTranslation('today')
  const { can } = usePermission()
  const a = data.alerts
  const age = splitMins(a.oldestUnassignedMins)
  const items: { key: string; icon: typeof Inbox; tone: 'danger' | 'warning' | 'violet' | 'info'; title: string; body?: string; action?: ReactElement }[] = []
  if (a.unassigned) items.push({
    key: 'unassigned', icon: Inbox, tone: 'danger', title: t('admin.alerts.unassigned', { count: a.unassigned }),
    body: t('admin.alerts.oldest', { time: age.d ? t('due.days', { count: age.d }) : age.h ? t('due.hours', { h: age.h, m: age.m }) : t('due.mins', { count: age.m }) }),
    action: can('lead.assign') ? <Button size="sm" variant="secondary" onClick={onAutoAssign} data-testid="admin-auto-assign"><Wand2 />{t('admin.alerts.autoAssign')}</Button> : undefined,
  })
  for (const d of a.deactivatedOwners) items.push({
    key: `deact-${d.user.id}`, icon: UserX, tone: 'warning', title: t('admin.alerts.deactivated', { name: d.user.name, count: d.count }), body: t('admin.alerts.deactivatedBody'),
    action: can('lead.assign') ? <Button size="sm" variant="secondary" onClick={() => onRedistribute(d.user.id, d.user.name)}>{t('admin.alerts.redistribute')}</Button> : undefined,
  })
  if (a.duplicates.length) items.push({ key: 'dupes', icon: CopyCheck, tone: 'violet', title: t('admin.alerts.duplicates', { count: a.duplicates.length }) })
  if (a.missingLeadData.length) items.push({ key: 'missingLeads', icon: FileWarning, tone: 'info', title: t('admin.alerts.missingLeads', { count: a.missingLeadData.length }), body: t('admin.alerts.missingLeadsBody'), action: <Button asChild size="sm" variant="ghost"><Link to={paths.leads()}>{t('admin.alerts.review')}</Link></Button> })
  if (a.incompleteProperties.length) items.push({ key: 'props', icon: FileWarning, tone: 'info', title: t('admin.alerts.properties', { count: a.incompleteProperties.length }), body: a.incompleteProperties.slice(0, 2).map((p) => p.title).join(', '), action: <Button asChild size="sm" variant="ghost"><Link to={paths.properties()}>{t('admin.alerts.review')}</Link></Button> })
  return (
    <SectionCard id="today-alerts" title={t('admin.alerts.title')} icon={AlertTriangle} data-testid="admin-alerts">
      {items.length === 0 ? (
        <EmptyState compact illustration={EmptyTasks} title={t('admin.alerts.emptyTitle')} body={t('admin.alerts.emptyBody')} />
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((it) => (
            <li key={it.key} className={cn('rounded-lg border p-3', ALERT_BG[it.tone])}>
              <div className="flex items-start gap-3">
                <IconTile icon={it.icon} tone={it.tone} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{it.title}</p>
                  {it.body && <p className="mt-0.5 text-meta text-muted-foreground">{it.body}</p>}
                  {it.key === 'dupes' && (
                    <ul className="mt-1.5 flex flex-col gap-1">
                      {a.duplicates.slice(0, 3).map((d) => (
                        <li key={d.lead.id} className="text-meta">
                          <Link to={paths.lead(d.lead.id)} className="font-medium hover:underline">{d.lead.name} ({d.lead.id})</Link>
                          <span className="text-muted-foreground"> ↔ </span>
                          <Link to={paths.lead(d.other.id)} className="hover:underline">{d.other.name} ({d.other.id})</Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {it.action && <div className="shrink-0">{it.action}</div>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="sr-only">{db.meta.anchorDate}</p>
    </SectionCard>
  )
}

function InsightsCard({ insights }: { insights: Insight[] }) {
  const { t } = useTranslation('today')
  return (
    <SectionCard title={t('admin.insights.title')} icon={Lightbulb} data-testid="admin-insights" action={<DemoAIBadge mode="simulated" />}>
      {insights.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('admin.insights.empty')}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {insights.map((ins) => (
            <li key={ins.key}>
              <Link to={insightPath(ins.link)} className="group flex items-start gap-2.5 rounded-md p-1.5 -m-1.5 hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" data-testid="insight">
                <span aria-hidden="true" className={cn('mt-1.5 size-2 shrink-0 rounded-full', TONE[ins.tone].solid)} />
                <span className="flex-1 text-sm"><InsightText insight={ins} /></span>
                <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-muted-foreground opacity-60 group-hover:opacity-100" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}

function ImportActivity({ data, db }: { data: AdminToday; db: DB }) {
  const { t, i18n } = useTranslation(['today', 'catalogue'])
  const { can } = usePermission()
  const tot = data.importTotals
  return (
    <SectionCard title={t('today:admin.imports.title')} description={t('today:admin.imports.subtitle', { jobs: tot.jobs, rows: tot.imported, dupes: tot.duplicates })} icon={Upload} data-testid="admin-imports"
      action={<Button asChild size="sm" variant="ghost"><Link to={paths.importHistory()}>{t('today:admin.imports.history')}<ArrowUpRight /></Link></Button>}
    >
      {data.imports.length === 0 ? (
        <EmptyState compact illustration={EmptyImport} title={t('today:admin.imports.emptyTitle')}
          primary={can('import.leads') ? <Button asChild size="sm"><Link to={paths.import()}>{t('today:admin.imports.start')}</Link></Button> : undefined} />
      ) : (
        <ul className="flex flex-col divide-y divide-border/70">
          {data.imports.map((j) => {
            const by = db.users.find((u) => u.id === j.createdBy)
            return (
              <li key={j.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <IconTile icon={GaugeIcon} tone={j.status === 'completed' ? 'success' : j.status === 'failed' ? 'danger' : 'warning'} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{j.fileName}</p>
                  <p className="truncate text-meta text-muted-foreground">{[t(`today:admin.imports.kind.${j.kind}`), fmtDate(j.createdAt, i18n.language), by ? firstName(by.name) : null].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="flex flex-col items-end gap-0.5 text-meta tabular-nums">
                  <span className="font-semibold text-success">{t('today:admin.imports.imported', { count: j.counts.imported })}</span>
                  {j.counts.duplicates > 0 && <span className="text-muted-foreground">{t('today:admin.imports.dupes', { count: j.counts.duplicates })}</span>}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </SectionCard>
  )
}


const ALERT_BG = { danger: 'bg-danger-soft/40', warning: 'bg-warning-soft/40', violet: 'bg-violet-soft/40', info: 'bg-info-soft/40' } as const
