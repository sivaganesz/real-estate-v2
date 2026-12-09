/**
 * The Pipeline summary row (owner's pick, concept P1), at the height of the old KPI row: four small cards in a 2×2
 * grid (open leads, win rate with a won / lost bar, the weakest step, what needs attention), a green Booked card with a
 * 30 days / 90 days / all time switch and the running total as a step chart (the latest booking when the period is empty), and a "Lost · 30 days" card showing where those leads dropped out.
 */
import { useState, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { AlarmClock, Check, ChevronDown, TrendingDown, TrendingUp, Trophy, Users, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { UserAvatar } from '@/components/shared/user-avatar'
import type { PipelineStageKey, User } from '@/domain/types'
import { fmtDate, inrShort } from '@/lib/format'
import { cn } from '@/lib/utils'
import { LOST_STEPS, type BookedPeriod, type LostStep, type bookedWindow, type lostWindow } from '../lib/pipeline-summary'
import type { PipelineTotals } from '../lib/pipeline'

type Booked = ReturnType<typeof bookedWindow>
type Lost = ReturnType<typeof lostWindow>

function Small({ label, icon: Icon, tone, value, valueClass, sub, children, onClick, testId }: {
  label: string; icon: LucideIcon; tone: string; value: ReactNode; valueClass?: string; sub: ReactNode; children?: ReactNode; onClick?: () => void; testId?: string
}) {
  const body = (
    <>
      <span className="flex items-center justify-between gap-2 text-meta font-medium text-muted-foreground">
        <span className="truncate">{label}</span>
        <span aria-hidden="true" className={cn('flex size-6 shrink-0 items-center justify-center rounded-md', tone)}><Icon className="size-3.5" /></span>
      </span>
      <span className={cn('block text-xl leading-tight font-bold tabular-nums', valueClass)}>{value}</span>
      <span className="block truncate text-meta text-muted-foreground">{sub}</span>
      {children}
    </>
  )
  const cls = 'flex min-w-0 flex-col justify-center rounded-2xl border bg-card px-3.5 py-2 text-left shadow-card'
  return onClick
    ? <button type="button" onClick={onClick} className={cn(cls, 'transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none')} data-testid={testId}>{body}</button>
    : <div className={cls} data-testid={testId}>{body}</div>
}

const Avatars = ({ users, className }: { users: User[]; className?: string }) => (
  <span className={cn('flex shrink-0', className)}>
    {users.slice(0, 3).map((u, i) => <UserAvatar key={u.id} name={u.name} size="xs" className={cn('rounded-full ring-2 ring-card', i > 0 && '-ml-1.5')} />)}
  </span>
)

const PERIODS: BookedPeriod[] = [30, 90, 'all']

export function PipelineSummary({ totals, openLeads, weakest, attention, booked, lost, users, onStalled, stalledOn, onStage, period, onPeriod }: {
  totals: PipelineTotals
  openLeads: number
  weakest: { from: PipelineStageKey; to: PipelineStageKey; pct: number } | null
  attention: { overdue: number; stalled: number }
  booked: Booked
  lost: Lost
  users: User[]
  onStalled: () => void
  stalledOn: boolean
  onStage: (s: PipelineStageKey) => void
  period: BookedPeriod
  onPeriod: (p: BookedPeriod) => void
}) {
  const { t, i18n } = useTranslation(['pipeline', 'catalogue'])
  const who = (ids: string[]) => ids.map((id) => users.find((u) => u.id === id)).filter((u): u is User => !!u)
  const closed = totals.wonCount + totals.lostCount
  const maxWhere = Math.max(1, ...LOST_STEPS.map((s) => lost.where[s]))
  // the step chart: the running booked total across the 30 days (flat line when nothing was booked)
  const top = Math.max(1, booked.value)
  const path = booked.steps.reduce((d, p) => `${d} H${(p.x * 300).toFixed(1)} V${(84 - (p.y / top) * 76).toFixed(1)}`, 'M0 84') + ' H300'
  const [mobileOpen, setMobileOpen] = useState(false)
  return (
    <div data-testid="pipeline-kpis">
      <button
        type="button"
        onClick={() => setMobileOpen((v) => !v)}
        aria-expanded={mobileOpen}
        className="flex w-full items-center justify-between gap-2 rounded-xl border bg-card px-3.5 py-2.5 text-left text-meta shadow-card md:hidden"
      >
        <span className="min-w-0 truncate tabular-nums">
          <strong className="font-semibold text-foreground">{openLeads}</strong> {t('pipeline:summary.open').toLowerCase()} · <strong className="font-semibold text-foreground">{inrShort(totals.openValue)}</strong> · {closed ? `${totals.winRate}%` : '—'} {t('pipeline:summary.winRate').toLowerCase()} · <strong className="font-semibold text-success">{inrShort(booked.value)}</strong>
        </span>
        <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', mobileOpen && 'rotate-180')} aria-hidden="true" />
      </button>
      <div className={cn('grid-cols-1 gap-3 md:grid md:grid-cols-2 xl:h-[184px] xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1.3fr)_minmax(0,1.1fr)]', mobileOpen ? 'mt-3 grid' : 'hidden')}>
      <div className="grid grid-cols-2 gap-3 md:col-span-2 md:grid-cols-4 xl:col-span-1 xl:grid-cols-2 xl:grid-rows-2">
        <Small label={t('pipeline:summary.open')} icon={Users} tone="bg-primary-soft text-primary" value={openLeads}
          sub={t('pipeline:summary.openSub', { value: inrShort(totals.openValue) })} testId="kpi-open" />
        <Small label={t('pipeline:summary.winRate')} icon={Trophy} tone="bg-success-soft text-success" value={closed ? `${totals.winRate}%` : '—'}
          sub={t('pipeline:summary.winSub', { won: totals.wonCount, lost: totals.lostCount })} testId="kpi-win">
          {closed > 0 && (
            <span aria-hidden="true" className="mt-1.5 flex h-1.5 gap-0.5">
              <span className="rounded-full bg-success" style={{ flex: totals.wonCount }} />
              <span className="rounded-full bg-danger" style={{ flex: totals.lostCount }} />
            </span>
          )}
        </Small>
        <Small label={t('pipeline:summary.weakest')} icon={TrendingDown} tone="bg-danger-soft text-danger" valueClass={weakest ? 'text-danger' : undefined}
          value={weakest ? `${weakest.pct}%` : '—'}
          sub={weakest ? `${t(`catalogue:stageShort.${weakest.from}`)} → ${t(`catalogue:stageShort.${weakest.to}`)}` : t('pipeline:summary.weakestNone')}
          onClick={weakest ? () => onStage(weakest.from) : undefined} testId="kpi-weakest" />
        <Small label={t('pipeline:summary.attention')} icon={AlarmClock} tone="bg-warning-soft text-warning" valueClass={attention.overdue + attention.stalled ? 'text-warning' : undefined}
          value={attention.overdue + attention.stalled}
          sub={t('pipeline:summary.attentionSub', { overdue: attention.overdue, stalled: attention.stalled })}
          onClick={onStalled} testId="kpi-attention">
          {stalledOn && <span className="sr-only">{t('pipeline:kpi.stalledOn')}</span>}
        </Small>
      </div>

      <div className="booked-card flex min-h-44 min-w-0 flex-col rounded-2xl p-4 text-white shadow-card xl:min-h-0" data-testid="kpi-booked">
        <span className="flex items-center justify-between gap-2 text-meta font-medium text-white/85">
          <span className="inline-flex min-w-0 items-center gap-1.5"><Check className="size-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{t('pipeline:summary.bookedTitle')}</span></span>
          <span className="inline-flex shrink-0 rounded-full bg-black/15 p-0.5" role="group" aria-label={t('pipeline:summary.period')}>
            {PERIODS.map((p) => (
              <button
                key={String(p)} type="button" onClick={() => onPeriod(p)} aria-pressed={period === p}
                className={cn('rounded-full px-2 py-0.5 text-micro font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none', period === p ? 'bg-white text-success' : 'text-white/85 hover:bg-white/15')}
                data-testid={`booked-period-${p}`}
              >{t(`pipeline:summary.periods.${p}`)}</button>
            ))}
          </span>
        </span>
        <button type="button" onClick={() => onStage('booked')} className="mt-1 rounded-md text-left focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none">
          <span className="flex items-baseline gap-2">
            <span className="text-2xl leading-tight font-bold tabular-nums">{inrShort(booked.value)}</span>
            {booked.change !== null && booked.change !== 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/18 px-2 py-0.5 text-micro font-semibold">
                {booked.change > 0 ? <TrendingUp className="size-3" aria-hidden="true" /> : <TrendingDown className="size-3" aria-hidden="true" />}
                {t('pipeline:summary.vsBefore', { n: `${booked.change > 0 ? '+' : ''}${booked.change}` })}
              </span>
            )}
          </span>
          <span className="flex items-center justify-between gap-2">
            <span className="truncate text-meta text-white/85">
              {booked.count
                ? [t('pipeline:summary.bookedSub', { count: booked.count, avg: inrShort(booked.avg) }), booked.nowWon ? t('pipeline:summary.nowWon', { count: booked.nowWon }) : ''].filter(Boolean).join(' · ')
                : booked.last
                  ? t('pipeline:summary.bookedLast', { period: t(`pipeline:summary.noneIn.${period}`), name: booked.last.name, days: booked.last.daysAgo, value: inrShort(booked.last.value) })
                  : t('pipeline:summary.bookedNever')}
            </span>
            <Avatars users={who(booked.owners)} />
          </span>
        </button>
        <svg viewBox="0 0 300 90" preserveAspectRatio="none" className="mt-1 min-h-6 w-full flex-1" aria-hidden="true">
          <path d={`${path} V90 H0Z`} fill="rgb(255 255 255 / .14)" />
          <path d={path} fill="none" stroke="#fff" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="flex justify-between text-micro text-white/75">
          <span>{period === 'all' ? fmtDate(booked.since, i18n.language) : t('pipeline:summary.daysAgoN', { n: period })}</span><span>{t('pipeline:summary.today')}</span>
        </span>
      </div>

      <button
        type="button" onClick={() => onStage('lost')}
        className="flex min-w-0 flex-col rounded-2xl border bg-card p-4 text-left shadow-card transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        data-testid="kpi-lost"
      >
        <span className="flex items-center justify-between gap-2 text-meta font-medium text-danger">
          <span className="inline-flex items-center gap-1.5"><X className="size-3.5" aria-hidden="true" />{t('pipeline:summary.lost')}</span>
          <Avatars users={who(lost.owners)} />
        </span>
        <span className="text-2xl leading-tight font-bold text-danger tabular-nums">{inrShort(lost.value)}</span>
        <span className="truncate text-meta text-muted-foreground">
          {lost.count ? t('pipeline:summary.lostSub', { count: lost.count, reason: lost.topReason ? t(`catalogue:lostReason.${lost.topReason}`) : '' }) : t('pipeline:summary.lostNone')}
        </span>
        <span className="mt-auto pt-1 text-micro text-muted-foreground">{t('pipeline:summary.where')}</span>
        <span className="mt-1 grid grid-cols-5 items-end gap-2" role="img" aria-label={LOST_STEPS.map((s) => `${t(`pipeline:summary.step.${s}`)} ${lost.where[s]}`).join(', ')}>
          {LOST_STEPS.map((s: LostStep) => (
            <span key={s} className="flex flex-col items-center gap-0.5">
              <span className={cn('text-micro font-semibold tabular-nums', lost.where[s] ? 'text-danger' : 'text-muted-foreground')}>{lost.where[s]}</span>
              <span className={cn('block w-full max-w-10 rounded-md', lost.where[s] ? 'bg-linear-to-b from-danger/70 to-danger' : 'bg-muted')} style={{ height: `${Math.max(4, (lost.where[s] / maxWhere) * 26)}px` }} />
              <span className="w-full truncate text-center text-micro text-muted-foreground">{t(`pipeline:summary.step.${s}`)}</span>
            </span>
          ))}
        </span>
      </button>
      </div>
    </div>
  )
}
