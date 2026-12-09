/**
 * The Today banner for all three roles (owner's pick, concept C2 with inline stats): the greeting row with the AI brief
 * and two actions, four inline stats, a timeline of the working day (9 AM to 6 PM) with a Now marker and a "day done"
 * scene at the end, and on the right a teal panel (Your day, Team follow-ups, Pipeline value). Presentational: each
 * role's view gathers the data.
 */
import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { isSameLocalDay } from '@/lib/dates'
import { fmtTime } from '@/lib/format'
import { cn } from '@/lib/utils'

export type DayKind = 'done' | 'overdue' | 'visit' | 'followUp' | 'call'
/** One thing on today's timeline or road. `at` places it on the timeline; `onClick` jumps to it. */
export type DayEvent = { id: string; kind: DayKind; at: string; label: string; shortLabel?: string; onClick?: () => void }

const DOT: Record<DayKind, string> = {
  done: 'bg-success', overdue: 'bg-danger', visit: 'bg-warning', followUp: 'bg-primary', call: 'bg-info',
}
const STROKE: Record<DayKind, string> = {
  done: 'var(--success)', overdue: 'var(--danger)', visit: 'var(--warning)', followUp: 'var(--hero-foreground)', call: 'oklch(0.85 0.08 230)',
}

/** The banner shell: the sky-tinted main part and, from lg, the teal panel on its right. */
export function TodayBanner({ greeting, sub, brief, actions, stats, timeline, side }: {
  greeting: ReactNode; sub: ReactNode; brief?: ReactNode; actions: ReactNode; stats: ReactNode; timeline: ReactNode; side: ReactNode
}) {
  return (
    <section data-testid="today-hero" aria-labelledby="today-greeting" className="grid overflow-hidden rounded-2xl border bg-linear-to-br from-sky-soft to-sky-strong shadow-card lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="@container flex min-w-0 flex-col gap-4 p-4 md:p-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
          <div className="mr-auto flex min-w-0 items-center gap-3">
            <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-card text-warning shadow-xs">
              <SunIcon />
            </span>
            <div className="min-w-0">
              <h1 id="today-greeting" className="truncate text-xl leading-tight font-[650] tracking-[-0.015em] text-foreground [:lang(ta)_&]:tracking-normal">{greeting}</h1>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-meta text-muted-foreground">{sub}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        </div>
        {brief && <div className="-mt-2 max-w-4xl text-sm sm:pl-13 leading-relaxed text-pretty text-muted-foreground [&_strong]:font-semibold [&_strong]:text-foreground" data-testid="today-brief">{brief}</div>}
        {stats}
        <div className="mt-auto">{timeline}</div>
      </div>
      {side}
    </section>
  )
}

const SunIcon = () => (
  <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
)

/** A small pulsing "Live" mark for the greeting line. */
export const LiveDot = ({ label }: { label: string }) => (
  <span className="inline-flex items-center gap-1">
    <span aria-hidden="true" className="size-1.5 rounded-full bg-danger ring-3 ring-danger/20" />{label}
  </span>
)

/** One inline stat: round tinted icon, the number with its label, one line of context. No box; thin dividers between. */
export type InlineStat = { key: string; icon: LucideIcon; tone: 'warning' | 'danger' | 'success' | 'primary'; value: ReactNode; label: string; context: string; onClick?: () => void; testId?: string }
const TONE_ICON = { warning: 'bg-warning-soft text-warning', danger: 'bg-danger-soft text-danger', success: 'bg-success-soft text-success', primary: 'bg-primary-soft text-primary' }

export function InlineStats({ stats }: { stats: InlineStat[] }) {
  return (
    <ul className="grid grid-cols-2 gap-y-3 @2xl:grid-cols-4">
      {stats.map((s, i) => {
        const body = (
          <>
            <span aria-hidden="true" className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', TONE_ICON[s.tone])}><s.icon className="size-4" /></span>
            <span className="flex min-w-0 flex-col">
              <span className="flex min-w-0 items-baseline gap-1.5 max-sm:flex-col max-sm:items-start max-sm:gap-0">
                <span className={cn('text-[1.375rem] leading-tight font-bold tabular-nums', s.tone === 'danger' && s.value !== 0 && 'text-danger')}>{s.value}</span>
                <span className="max-w-full truncate text-ui font-semibold group-hover:underline">{s.label}</span>
              </span>
              <span className="truncate text-meta text-muted-foreground">{s.context}</span>
            </span>
          </>
        )
        const cls = 'group flex w-full min-w-0 items-center gap-2.5 rounded-md text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
        return (
          <li key={s.key} data-testid={s.testId} className={cn('min-w-0 pr-3', i === 0 && 'pl-0', i === 1 && 'border-l border-foreground/10 pl-3 @2xl:pl-4', i === 2 && 'pl-0 @2xl:border-l @2xl:border-foreground/10 @2xl:pl-4', i === 3 && 'border-l border-foreground/10 pl-3 @2xl:pl-4')}>
            {s.onClick ? <button type="button" onClick={s.onClick} className={cls}>{body}</button> : <div className={cls}>{body}</div>}
          </li>
        )
      })}
    </ul>
  )
}

/** The working day, 9 AM to 6 PM: a dot per event (earlier or later ones sit at an edge), the Now marker, hour marks,
 * and at the end a small house under the moon: the day is done. */
const DAY_START = 9
const DAY_END = 18
export function DayTimeline({ events, now, next, title, labels, legend = ['done', 'overdue', 'visit', 'followUp', 'call'] }: {
  events: DayEvent[]; now: Date; next?: string
  /** Heading above the line (default: Today's timeline). */
  title?: string
  /** What each colour means for this role (default: Done, Overdue, Visit, Follow-up, Call). */
  labels?: Partial<Record<DayKind, string>>
  legend?: DayKind[]
}) {
  const { t, i18n } = useTranslation('today')
  const day = new Date(now); day.setHours(0, 0, 0, 0)
  const hourOf = (iso: string) => (new Date(iso).getTime() - day.getTime()) / 3_600_000
  const nowH = hourOf(now.toISOString())
  const start = DAY_START, end = DAY_END
  const pct = (h: number) => Math.min(100, Math.max(0, ((h - start) / (end - start)) * 100))
  const nowPct = pct(nowH)
  const todayEvents = events.filter((e) => isSameLocalDay(e.at, now))
  const placed = todayEvents.map((e) => { const h = hourOf(e.at); return { ...e, early: h < start, late: h > end, x: pct(h) } })
  const hours = [9, 11, 13, 15, 17]
  const kindLabel = (k: DayKind) => labels?.[k] ?? t(`v2.timeline.kind.${k}`)
  const hourLabel = (h: number) => { const d = new Date(day); d.setHours(h); return new Intl.DateTimeFormat(i18n.language === 'ta' ? 'ta-IN' : 'en-IN', { hour: 'numeric', hour12: true }).format(d) }
  return (
    <div className="flex flex-col gap-1" data-testid="today-timeline">
      <p className="flex flex-wrap items-baseline justify-between gap-2 text-ui font-semibold">
        {title ?? t('v2.timeline.title')}
        {next && <span className="text-meta font-medium text-muted-foreground">{next}</span>}
      </p>
      <div className="flex items-end gap-2 pt-7">
        <div className="relative h-12 min-w-0 flex-1">
          <span aria-hidden="true" className="absolute inset-x-0 top-3.5 h-0.5 rounded-full bg-foreground/10" />
          <span aria-hidden="true" className="absolute left-0 top-3.5 h-0.5 rounded-full bg-muted-foreground/50" style={{ width: `${nowPct}%` }} />
          {placed.map((e) => (
            <Tooltip key={e.id}>
              <TooltipTrigger asChild>
                <button
                  type="button" onClick={e.onClick}
                  aria-label={`${kindLabel(e.kind)}: ${e.label}`}
                  className={cn('absolute top-2 size-3.5 -translate-x-1/2 rounded-full border-2 border-card shadow-xs transition-transform hover:scale-125 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none', DOT[e.kind])}
                  style={{ left: `${e.x}%` }}
                />
              </TooltipTrigger>
              <TooltipContent>{e.early ? t('v2.timeline.earlier') : e.late ? t('v2.timeline.later') : fmtTime(e.at, i18n.language)} · {e.label}</TooltipContent>
            </Tooltip>
          ))}
          <span className="absolute top-0 h-7 w-0.5 -translate-x-1/2 rounded-full bg-foreground" style={{ left: `${nowPct}%` }} aria-hidden="true">
            <span className={cn('absolute -top-5.5 rounded-md bg-foreground px-1.5 py-0.5 text-micro font-bold whitespace-nowrap text-background', nowPct < 12 ? 'left-0' : nowPct > 84 ? 'right-1' : 'left-1/2 -translate-x-1/2')}>
              {t('v2.timeline.now', { time: fmtTime(now.toISOString(), i18n.language) })}
            </span>
          </span>
          {hours.map((h) => (
            <span key={h} aria-hidden="true" className={cn('absolute top-7 text-micro whitespace-nowrap text-muted-foreground tabular-nums', h === start ? 'left-0' : '-translate-x-1/2', (h === 11 || h === 15) && 'max-sm:hidden')} style={h === start ? undefined : { left: `${pct(h)}%` }}>
              {hourLabel(h)}
            </span>
          ))}
        </div>
        <DayDoneScene label={t('v2.timeline.dayDone', { time: hourLabel(end) })} />
      </div>
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-micro text-muted-foreground">
        {legend.map((k) => (
          <span key={k} className="inline-flex items-center gap-1"><span aria-hidden="true" className={cn('size-2 rounded-full', DOT[k])} />{kindLabel(k)}</span>
        ))}
      </p>
    </div>
  )
}

/** The end of the line: a lit house on a hill under the moon and a first star, "Day done 20:00". */
function DayDoneScene({ label }: { label: string }) {
  return (
    <span className="ml-2 flex shrink-0 flex-col items-center gap-0.5" title={label}>
      <svg viewBox="0 0 64 48" className="h-12 w-16" role="img" aria-label={label}>
        <path d="M44 6a7 7 0 1 0 8 9 5.5 5.5 0 1 1-8-9z" fill="var(--sun)" />
        <path d="M14 8l1 2.2 2.4.3-1.8 1.6.5 2.3-2.1-1.2-2.1 1.2.5-2.3-1.8-1.6 2.4-.3z" fill="var(--sun)" opacity=".8" />
        <ellipse cx="32" cy="52" rx="34" ry="14" fill="var(--hill)" />
        <path d="M20 31 L32 21 L44 31 Z" fill="var(--bldg-3)" />
        <rect x="23" y="30" width="18" height="14" rx="1.5" fill="var(--bldg-2)" />
        <rect x="30" y="36" width="5" height="8" fill="var(--bldg-3)" />
        <rect x="25.5" y="33" width="3.5" height="3.5" fill="var(--window)" /><rect x="36" y="33" width="3.5" height="3.5" fill="var(--window)" />
        <path d="M49 26v16" stroke="var(--foreground)" strokeWidth="1.5" opacity=".6" /><path d="M49 26l8 3-8 3z" fill="var(--hero-accent)" />
      </svg>
      <span className="text-micro font-medium text-muted-foreground tabular-nums">{label}</span>
    </span>
  )
}

/** The Your day road: one stop per priority (done first, then the open ones in order), ending at a house and flag.
 * Drawn for the narrow teal panel; the next stop and visits carry a first name. */
export function DayRoad({ stops, label }: { stops: DayEvent[]; label: string }) {
  const shown = stops.slice(0, 8)
  const more = stops.length - shown.length
  const n = Math.max(shown.length, 1)
  const W = 420, x0 = 12, x1 = 360
  const pts = shown.map((_, i) => {
    const x = n === 1 ? (x0 + x1) / 2 : x0 + 26 + ((x1 - x0 - 44) * i) / (n - 1)
    return [x, 62 + 14 * Math.sin(i * 1.2 + 0.5)] as const
  })
  const all = [[x0, 72] as const, ...pts, [x1 + 14, 52] as const]
  // a smooth line through the points (Catmull-Rom as cubic Béziers); segment i ends at all[i]
  const seg = (i: number) => {
    const p = all[i], p0 = all[i - 2] ?? all[i - 1], p1 = all[i - 1], p3 = all[i + 1] ?? p
    const c1 = [p1[0] + (p[0] - p0[0]) / 6, p1[1] + (p[1] - p0[1]) / 6], c2 = [p[0] - (p3[0] - p1[0]) / 6, p[1] - (p3[1] - p1[1]) / 6]
    return `C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p[0]} ${p[1]}`
  }
  const d = `M${all[0][0]} ${all[0][1]} ` + all.slice(1).map((_, k) => seg(k + 1)).join(' ')
  const lastDone = shown.reduce((k, s, i) => (s.kind === 'done' ? i : k), -1)
  // the done stretch: the same curve, from the start up to the last done stop (all[lastDone + 1])
  const dDone = lastDone >= 0 ? `M${all[0][0]} ${all[0][1]} ` + Array.from({ length: lastDone + 1 }, (_, k) => seg(k + 1)).join(' ') : ''
  const next = lastDone + 1
  return (
    <svg viewBox={`0 0 ${W} 112`} preserveAspectRatio="xMinYMid meet" className="h-auto max-h-28 w-full max-w-md" role="img" aria-label={label} data-testid="today-road">
      <path d={d} fill="none" stroke="rgb(255 255 255 / .16)" strokeWidth="14" strokeLinecap="round" />
      <path d={d} fill="none" stroke="rgb(255 255 255 / .55)" strokeWidth="1.6" strokeDasharray="2 7" strokeLinecap="round" />
      {dDone && <path d={dDone} fill="none" stroke="var(--hero-accent)" strokeWidth="5" strokeLinecap="round" opacity=".9" />}
      <g fontFamily="inherit" fontSize="15" fontWeight="600" textAnchor="middle">
        {shown.map((s, i) => {
          const [x, y] = pts[i]
          const named = i === next || s.kind === 'visit'
          return (
            <g key={s.id}>
              {s.kind === 'done' ? (
                <>
                  <circle cx={x} cy={y} r="10" fill="var(--success)" stroke="var(--hero-raised)" strokeWidth="3" />
                  <path d={`M${x - 4.5} ${y}l3.5 3.5 5.5-6`} stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" />
                </>
              ) : <circle cx={x} cy={y} r={i === next ? 11 : 9} fill={i === next ? 'var(--hero-accent)' : 'var(--hero-raised)'} stroke={i === next ? 'var(--hero-raised)' : STROKE[s.kind]} strokeWidth="3.5" />}
              {named && s.shortLabel && <text x={x} y={y + (y > 62 ? 30 : -18)} fill="rgb(255 255 255 / .92)">{s.shortLabel}</text>}
            </g>
          )
        })}
        {more > 0 && <text x={x1 - 4} y="104" fill="rgb(255 255 255 / .75)" fontSize="14">+{more}</text>}
      </g>
      <g transform={`translate(${x1 + 6} 26)`}>
        <path d="M0 16 L15 4 L30 16 Z" fill="rgb(255 255 255 / .75)" />
        <rect x="4" y="15" width="22" height="18" rx="2" fill="rgb(255 255 255 / .45)" />
        <path d="M36 2 V 32" stroke="#fff" strokeWidth="2" opacity=".8" /><path d="M36 2 l11 4 -11 4z" fill="var(--hero-accent)" />
      </g>
    </svg>
  )
}
