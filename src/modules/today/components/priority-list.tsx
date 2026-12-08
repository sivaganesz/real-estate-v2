/**
 * The ranked priority list (ROLE_RESEARCH §5.1): every row answers "why this, now?" with a reason chip, a due time and
 * one-click actions: the main one (Call, or Record outcome after a visit), a strip of quick tools (WhatsApp, Log outcome,
 * Reschedule, Open) and a round Done. Each action writes through a service, the
 * list is derived from the store, so the row leaves or moves the moment the work is done: an inbox to zero.
 */
import { useRef, useState, type ReactNode } from 'react'
import {
  AlarmClock, ArrowUpRight, Building2, CalendarCheck, Check, ClipboardPen, Flame, Hourglass, ListChecks, MessageCircle, Phone, PhoneForwarded,
  PhoneIncoming, type LucideIcon,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { paths } from '@/app/paths'
import { EmptyTasks } from '@/components/illustrations'
import { EmptyState } from '@/components/shared/empty-state'
import { FilteredEmpty } from '@/components/shared/filtered-empty'
import { IconTile } from '@/components/shared/icon-tile'
import { Segmented } from '@/components/shared/segmented'
import { SectionCard } from '@/components/shared/section-card'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { DB, Lead } from '@/domain/types'
import { usePermission } from '@/hooks/use-permission'
import { useReducedMotion } from '@/hooks/use-reduced-motion'
import { fmtDate, fmtTime } from '@/lib/format'
import type { LeadScore } from '@/lib/scoring'
import { TONE, temperatureTone, type Tone } from '@/lib/tones'
import { cn } from '@/lib/utils'
import { telLink, waLink } from '@/lib/whatsapp'
import type { TodayItem, TodayKind } from '@/services/queries/today'
import { dueState, filterCounts, filterItems, itemKey, PRIORITY_FILTERS, reasonParams, splitMins, type PriorityFilter } from '../lib/slots'
import type { DoneItem } from '../lib/exec-summary'
import { LogOutcome } from './log-outcome'
import { RescheduleMenu } from './reschedule-menu'
import { useTodayActions } from './use-today-actions'

const KIND: Record<TodayKind, { icon: LucideIcon; tone: Tone }> = {
  uncalledNew: { icon: PhoneIncoming, tone: 'info' },
  visitSoon: { icon: Building2, tone: 'warning' },
  overdueTask: { icon: AlarmClock, tone: 'danger' },
  visitOutcome: { icon: ClipboardPen, tone: 'warning' },
  postVisitCall: { icon: PhoneForwarded, tone: 'violet' },
  hotNoContact: { icon: Flame, tone: 'hot' },
  stale: { icon: Hourglass, tone: 'neutral' },
  dueToday: { icon: CalendarCheck, tone: 'primary' },
}
const PAGE = 8

/** Keep one highest-priority row per lead while preserving lead-less tasks. */
function dedupeByLead(items: TodayItem[]): TodayItem[] {
  const seen = new Set<string>()
  return items.filter((it) => {
    if (!it.leadId) return true
    if (seen.has(it.leadId)) return false
    seen.add(it.leadId)
    return true
  })
}

export function PriorityList({ items, done, db, scores, now }: { items: TodayItem[]; done?: DoneItem[]; db: DB; scores: Map<string, LeadScore>; now: Date }) {
  const { t } = useTranslation('today')
  const [filter, setFilter] = useState<PriorityFilter | 'done'>('all')
  const [all, setAll] = useState(false)
  const uniqueItems = dedupeByLead(items)
  const counts = filterCounts(uniqueItems)
  const shown = filter === 'done' ? [] : filterItems(uniqueItems, filter)
  const visibleItems = all ? shown : shown.slice(0, PAGE)
  return (
    <SectionCard
      id="today-priorities"
      title={t('priority.title')}
      description={t('priority.subtitle', { count: uniqueItems.length })}
      icon={ListChecks}
      data-testid="priority-list"
      bodyClassName="flex flex-col gap-3"
    >
      <Segmented
        variant="tabs" label={t('priority.filter')} value={filter} onChange={(v) => { setFilter(v); setAll(false) }}
        segments={[
          ...PRIORITY_FILTERS.map((f) => ({ value: f as PriorityFilter | 'done', label: t(`priority.filters.${f}`), count: counts[f] })),
          ...(done ? [{ value: 'done' as const, label: t('priority.filters.done'), count: done.length }] : []),
        ]}
      />
      {filter === 'done' ? (
        <DoneList items={done ?? []} db={db} />
      ) : uniqueItems.length === 0 ? (
        <EmptyState
          illustration={EmptyTasks} compact title={t('priority.emptyTitle')} body={t('priority.emptyBody')}
          primary={<Button asChild size="sm"><Link to={paths.leads()}>{t('priority.emptyLeads')}</Link></Button>}
          secondary={<Button asChild size="sm" variant="ghost"><Link to={paths.tasks()}>{t('priority.emptyTasks')}</Link></Button>}
        />
      ) : shown.length === 0 ? (
        <FilteredEmpty title={t('priority.filteredEmpty')} onClear={() => setFilter('all')} />
      ) : (
        <ol className="@container flex flex-col divide-y divide-border/70" aria-label={t('priority.title')}>
          {visibleItems.map((it, i) => (
            <PriorityRow key={itemKey(it)} item={it} index={uniqueItems.indexOf(it) + 1} stagger={i} lead={db.leads.find((l) => l.id === it.leadId)} score={it.leadId ? scores.get(it.leadId) : undefined} now={now} db={db} />
          ))}
        </ol>
      )}
      {shown.length > PAGE && (
        <Button variant="ghost" size="sm" className="self-start" onClick={() => setAll((v) => !v)}>
          {all ? t('priority.showLess') : t('priority.showAll', { count: shown.length })}
        </Button>
      )}
    </SectionCard>
  )
}

/** What was finished today, latest first: the task or visit, the lead, and when. */
function DoneList({ items, db }: { items: DoneItem[]; db: DB }) {
  const { t, i18n } = useTranslation(['today', 'catalogue'])
  if (items.length === 0) return <p className="rounded-lg bg-muted/50 px-3 py-6 text-center text-sm text-muted-foreground" data-testid="done-empty">{t('today:priority.doneEmpty')}</p>
  return (
    <ol className="flex flex-col divide-y divide-border/70" aria-label={t('today:priority.filters.done')} data-testid="done-list">
      {items.map((d) => {
        const leadId = d.kind === 'task' ? d.task.leadId : d.appointment.leadId
        const lead = leadId ? db.leads.find((l) => l.id === leadId) : undefined
        const title = d.kind === 'task' ? d.task.title : t(`catalogue:appointmentType.${d.appointment.type}`)
        const to = d.kind === 'appointment' ? paths.appointment(d.appointment.id) : lead ? paths.lead(lead.id) : paths.tasks()
        return (
          <li key={d.kind === 'task' ? d.task.id : d.appointment.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0" data-testid="done-item">
            <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-success-soft text-success"><Check className="size-4" /></span>
            <div className="min-w-0 flex-1">
              <Link to={to} className="block truncate text-sm font-semibold hover:underline">{lead?.name ?? title}</Link>
              <p className="truncate text-meta text-muted-foreground line-through decoration-muted-foreground/40">{title}</p>
            </div>
            <span className="shrink-0 text-meta font-medium text-success tabular-nums">{t('today:priority.doneAt', { time: fmtTime(d.at, i18n.language) })}</span>
          </li>
        )
      })}
    </ol>
  )
}

function PriorityRow({ item, index, stagger, lead, score, now, db }: { item: TodayItem; index: number; stagger: number; lead?: Lead; score?: LeadScore; now: Date; db: DB }) {
  const { t, i18n } = useTranslation(['today', 'catalogue'])
  const { can, explain } = usePermission()
  const reduced = useReducedMotion()
  const act = useTodayActions()
  const [logOpen, setLogOpen] = useState(false)
  const k = KIND[item.kind]
  const due = dueState(item.dueAt, now)
  const task = item.ref.kind === 'task' ? db.tasks.find((x) => x.id === item.ref.id) : undefined
  const appt = item.ref.kind === 'appointment' ? db.appointments.find((x) => x.id === item.ref.id) : undefined
  const mayEditLead = !!lead && can('lead.edit', lead)
  const mayTask = task ? can('task.manage', task) : appt ? can('appointment.manage', appt) : mayEditLead
  const deniedTip = t(explain(task ? 'task.manage' : 'lead.edit').reasonKey, explain(task ? 'task.manage' : 'lead.edit').params)
  const temp = lead ? (lead.temperatureOverride ?? score?.temperature) : undefined
  const name = String(item.params.name || lead?.name || '')
  const reason = t(`today:reason.${item.reasonKey}`, reasonParams(item, (k, p) => t(k, p)))
  const has = (a: TodayItem['actions'][number]) => item.actions.includes(a)
  const msg = lead ? act.followUpText(lead) : ''
  const d = splitMins(due.mins)
  const [toolsOpen, setToolsOpen] = useState(false)
  const stripRef = useRef<HTMLDivElement>(null)
  const openTools = () => {
    setToolsOpen(true)
    // keyboard: move to the first tool that just appeared
    window.requestAnimationFrame(() => stripRef.current?.querySelector<HTMLElement>('[data-extra] a, [data-extra] button')?.focus())
  }
  type Tool = { key: string; node: ReactNode }
  const tools: Tool[] = []
  if (has('whatsapp') && lead?.phone) tools.push({ key: 'wa', node: (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button asChild size="icon-sm" variant="ghost" className="text-success hover:bg-success-soft hover:text-success">
          <a href={waLink(lead.phone, msg)} target="_blank" rel="noopener noreferrer" aria-label={t('today:actions.whatsapp')} onClick={() => { if (mayEditLead) act.whatsappSent(lead.id, msg) }} data-testid="today-wa">
            <MessageCircle />
          </a>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{t('today:actions.whatsappTip', { name: lead.name })}</TooltipContent>
    </Tooltip>
  ) })
  if (has('reschedule')) tools.push({ key: 'reschedule', node: <RescheduleMenu iconOnly now={now} current={item.dueAt} disabled={!mayTask} disabledReason={deniedTip} onPick={(at) => act.reschedule(item, at)} /> })
  const more: Tool[] = []
  if (has('recordOutcome') && appt && has('call') && lead?.phone) more.push({ key: 'call', node: (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button asChild size="icon-sm" variant="ghost"><a href={telLink(lead.phone)} aria-label={t('today:actions.call')} data-testid="today-call"><Phone /></a></Button>
      </TooltipTrigger>
      <TooltipContent>{t('today:actions.callTip', { name: lead.name })}</TooltipContent>
    </Tooltip>
  ) })
  if (has('logOutcome') && mayEditLead) more.push({ key: 'log', node: <LogOutcome iconOnly name={name} now={now} open={logOpen} onOpenChange={setLogOpen} onSave={(o) => act.logOutcome(item, o)} /> })
  if (has('openLead') || has('openAppointment')) more.push({ key: 'open', node: (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button asChild size="icon-sm" variant="ghost">
          <Link to={appt ? paths.appointment(appt.id) : lead ? paths.lead(lead.id) : paths.tasks()} aria-label={t('today:actions.open')}><ArrowUpRight /></Link>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{appt ? t('today:actions.openAppointment') : t('today:actions.openLead')}</TooltipContent>
    </Tooltip>
  ) })
  // always two in view: a row without WhatsApp or Reschedule shows its first other tool instead
  while (tools.length < 2 && more.length) tools.push(more.shift()!)
  const mainTools = tools
  const extraTools = more
  const dueText = due.state === 'overdue'
    ? t('today:due.overdue', { time: d.d ? t('today:due.days', { count: d.d }) : d.h ? t('today:due.hours', { h: d.h, m: d.m }) : t('today:due.mins', { count: d.m }) })
    : due.state === 'soon' ? t('today:due.inMins', { time: d.h ? t('today:due.hours', { h: d.h, m: d.m }) : t('today:due.mins', { count: d.m }) })
    : due.state === 'today' ? t('today:due.at', { time: fmtTime(item.dueAt, i18n.language) })
    : due.state === 'later' ? t('today:due.later') : ''

  return (
    <li
      id={`today-item-${itemKey(item)}`}
      data-testid="priority-item"
      data-kind={item.kind}
      className={cn('group flex scroll-mt-28 flex-col gap-2 py-3 first:pt-0 last:pb-0 @2xl:flex-row @2xl:items-center @2xl:gap-3', !reduced && stagger < 8 && 'animate-fade-up')}
      style={!reduced && stagger < 8 ? { animationDelay: `${stagger * 30}ms`, animationFillMode: 'both' } : undefined}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="mt-1 w-5 shrink-0 text-center text-micro font-semibold text-subtle-foreground tabular-nums" aria-label={t('today:priority.rank', { n: index })}>{index}</span>
        <IconTile icon={k.icon} tone={item.overdue ? 'danger' : k.tone} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            {lead ? (
              <Link to={paths.lead(lead.id)} className="truncate text-sm font-semibold hover:underline">{name}</Link>
            ) : <span className="truncate text-sm font-semibold">{name || String(item.params.title ?? '')}</span>}
            {temp && (
              <span className={cn('inline-flex items-center gap-1 text-meta', TONE[temp].text)}>
                <span aria-hidden="true" className={cn('size-1.5 rounded-full', temperatureTone[temp].solid)} />
                {t(`catalogue:temperature.${temp}`)}
              </span>
            )}
            {score && (
              <span
                className={cn('rounded-full px-1.5 text-micro leading-4 font-semibold tabular-nums', score.score >= 75 ? 'bg-success-soft text-success' : score.score >= 50 ? 'bg-warning-soft text-warning' : 'bg-muted text-muted-foreground')}
                title={t('today:priority.score')} aria-label={`${t('today:priority.score')} ${score.score}`} data-testid="priority-score"
              >{score.score}</span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className={cn('inline-flex min-h-5 items-center rounded-full px-2 py-0.5 text-meta leading-tight font-medium', TONE[item.overdue ? 'danger' : k.tone].soft, TONE[item.overdue ? 'danger' : k.tone].text)} data-testid="reason-chip">{reason}</span>
            {dueText && (
              <span className={cn('text-meta font-medium tabular-nums', due.state === 'overdue' ? 'text-danger' : due.state === 'soon' ? 'text-warning' : 'text-muted-foreground')} data-testid="priority-due">{dueText}</span>
            )}
            {item.params.title && item.ref.kind === 'task' && <span className="min-w-0 truncate text-meta text-muted-foreground @max-2xl:basis-full">{String(item.params.title)}</span>}
            {item.ref.kind === 'appointment' && appt && (
              <span className="min-w-0 truncate text-meta text-muted-foreground @max-2xl:basis-full">
                {[appt.propertyIds.map((pid) => db.properties.find((p) => p.id === pid)?.title).filter(Boolean).join(', ') || t(`catalogue:appointmentType.${appt.type}`), `${fmtDate(appt.start, i18n.language)}, ${fmtTime(appt.start, i18n.language)}`].join(' · ')}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-end gap-2 pl-8 @2xl:shrink-0 @2xl:pl-0">
        {/* the one thing to do now */}
        <span className="flex justify-end @2xl:w-[6.5rem] @2xl:shrink-0">
        {has('recordOutcome') && appt ? (
          <Button asChild size="sm" className="h-8 rounded-full px-3">
            <Link to={paths.appointment(appt.id)} title={t('today:appointments.recordOutcome')} aria-label={t('today:appointments.recordOutcome')} data-testid="today-record-outcome"><ClipboardPen /><span className="hidden @md:inline">{t('today:actions.record')}</span></Link>
          </Button>
        ) : has('call') && lead?.phone ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button asChild size="sm" className="h-8 rounded-full px-3">
                <a href={telLink(lead.phone)} onClick={() => { if (mayEditLead && has('logOutcome')) window.setTimeout(() => setLogOpen(true), 300) }} data-testid="today-call">
                  <Phone /><span className="hidden @md:inline">{t('today:actions.call')}</span>
                </a>
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('today:actions.callTip', { name: lead.name })}</TooltipContent>
          </Tooltip>
        ) : null}
        </span>
        {/* the quick tools: WhatsApp and Reschedule, the rest behind "+N" (shown on hover, focus or tap) */}
        <div
          ref={stripRef}
          data-open={toolsOpen || logOpen || undefined}
          onMouseLeave={() => setToolsOpen(false)}
          onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setToolsOpen(false) }}
          className="group/strip flex items-center rounded-full border bg-muted/40 p-0.5 [&_[data-slot=button]]:rounded-full"
          role="group" aria-label={t('today:actions.more')} data-testid="today-tools"
        >
          {mainTools.map((x) => <span key={x.key} className="flex w-8 justify-center">{x.node}</span>)}
          {extraTools.map((x) => (
            <span key={x.key} data-extra="" className="hidden w-8 justify-center group-hover/strip:flex group-data-[open]/strip:flex">{x.node}</span>
          ))}
          {extraTools.length > 0 ? (
            <button
              type="button" onClick={openTools}
              aria-label={t('today:actions.moreCount', { count: extraTools.length })} aria-expanded={false}
              className="flex h-7 w-8 items-center justify-center rounded-full text-meta font-semibold text-muted-foreground tabular-nums hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none group-hover/strip:hidden group-data-[open]/strip:hidden"
              data-testid="today-more"
            >+{extraTools.length}</button>
          ) : mainTools.length < 3 && <span aria-hidden="true" className="w-8" />}
        </div>
        {/* done: one round tick */}
        {/* keeps the Done column even when a row has none, so rows line up */}
        {!(has('done') && mayTask) && <span aria-hidden="true" className="size-8 shrink-0" />}
        {has('done') && mayTask && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button size="icon-sm" variant="outline" onClick={() => act.done(item)} aria-label={t('today:actions.done')} data-testid="today-done" className="size-8 rounded-full border-success/40 text-success hover:bg-success hover:text-success-foreground">
                <Check />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('today:actions.done')}</TooltipContent>
          </Tooltip>
        )}
      </div>
    </li>
  )
}
