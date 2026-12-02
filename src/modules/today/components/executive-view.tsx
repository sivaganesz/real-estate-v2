/**
 * Sales Executive Today (owner's design; master prompt §6, ROLE_RESEARCH §5.1). The deep teal greeting hero (brief,
 * New lead / Plan my day, four headline tiles) beside "Your day" (priorities done today and where to start); the AI
 * command card across the width; then two columns — priorities, my leads and visited-not-booked in 7, today's
 * appointments, targets, new matches and the insights assistant in 5 — and a bottom row: my pipeline, deals in motion,
 * spotlight. Below lg everything is one column in the order hero, your day, assistant, priorities, appointments, …
 */
import { useMemo } from 'react'
import { ArrowRight, CalendarClock, CalendarDays, Clock, Flame, ListChecks, PartyPopper, Phone, PhoneForwarded, Sparkles, Target, Trophy, UserPlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { paths } from '@/app/paths'
import { askAssistant } from '@/components/ai/chat-store'
import { DemoAIBadge } from '@/components/ai/demo-ai-badge'
import { ModuleAssistant } from '@/components/ai/module-assistant'
import { Button } from '@/components/ui/button'
import { OPEN_STAGES } from '@/domain/catalogue'
import { STICKY_COLUMN, useStickyColumn } from '@/hooks/use-sticky-column'
import { listedClients } from '@/lib/client-journey'
import { firstName, fmtTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { telLink } from '@/lib/whatsapp'
import { executiveBriefFacts, executiveToday, type TodayItem } from '@/services/queries/today'
import { visible } from '@/services/queries/visibility'
import { executiveBrief, greetingKey } from '../lib/brief'
import { doneTodayItems, spotlightLeads } from '../lib/exec-summary'
import { itemKey, reasonParams } from '../lib/slots'
import { AIQuickCommand } from './ai-quick-command'
import { AppointmentsTimeline } from './appointments-timeline'
import { LeadSections, MatchesCard, TargetsCard, VisitedStrip } from './exec-cards'
import { ClientMotionCard, PipelineCard, SpotlightCard } from './exec-summary-cards'
import { PriorityList } from './priority-list'
import { DayRoad, DayTimeline, TodayBanner, InlineStats, LiveDot, type DayEvent, type DayKind } from './today-banner'
import { HeroPill, TodaySidePanel } from './today-layout'
import { useToday } from './use-today'

/** Scrolls to a priority row and flashes it ("Start here"). */
function focusRow(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  el.classList.add('ring-2', 'ring-ai', 'rounded-md')
  window.setTimeout(() => el.classList.remove('ring-2', 'ring-ai', 'rounded-md'), 1600)
}

export function ExecutiveView() {
  const { t, i18n } = useTranslation(['today', 'catalogue'])
  // the two columns end at different heights: the shorter follows the scroll (lg up)
  const colLeft = useStickyColumn()
  const colRight = useStickyColumn()
  const { data, db, user, now } = useToday(executiveToday)
  const navigate = useNavigate()
  const facts = executiveBriefFacts(data, now)
  const brief = executiveBrief(facts)
  const mine = useMemo(() => visible.leads(db, user), [db, user])
  // the clients assigned to this user, as the Clients page lists them (booked property in our inventory)
  const clients = useMemo(() => listedClients(visible.clients(db, user).filter((c) => c.ownerId === user.id), db.properties), [db, user])
  const open = useMemo(() => mine.filter((l) => OPEN_STAGES.includes(l.stage)), [mine])
  const doneItems = useMemo(() => doneTodayItems(db, user.id, now), [db, user.id, now])
  const done = doneItems.length
  const total = done + data.items.length
  const top = data.items[0]
  const topLead = top?.leadId ? db.leads.find((l) => l.id === top.leadId) : undefined
  // Spotlight: the executive's own open leads only (never another executive's)
  const ownOpen = useMemo(() => open.filter((l) => l.ownerId === user.id), [open, user.id])
  // nothing waiting: the next appointment today, else the best-matching lead to work on
  const nextAppt = data.nextAppointment
  const nextApptLead = nextAppt?.leadId ? db.leads.find((l) => l.id === nextAppt.leadId) : undefined
  const pick = useMemo(() => (top || nextAppt ? undefined : spotlightLeads(ownOpen, db, now, 1)[0]), [top, nextAppt, ownOpen, db, now])
  const first = firstName(top?.params.name ? String(top.params.name) : '')
  const suggestions = [
    { label: t('assistant.chips.next'), command: 'Who should I call next?', icon: PhoneForwarded },
    ...(first ? [{ label: t('assistant.chips.reschedule', { name: first }), command: `Reschedule ${first}'s follow-up to tomorrow 5 PM`, icon: CalendarClock }] : []),
    { label: t('assistant.chips.tasks'), command: "Show today's pending tasks", icon: ListChecks },
    { label: t('assistant.chips.target'), command: "What's left for my target this month?", icon: Target },
  ]
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  const reason = top ? t(`reason.${top.reasonKey}`, reasonParams(top, (k, p) => t(k, p))) : ''
  // today's timeline and the Your day road: what was done, then the open priorities, plus today's appointments
  const leadName = (id?: string) => (id ? db.leads.find((l) => l.id === id)?.name : undefined)
  const kindOf = (it: TodayItem): DayKind => it.overdue ? 'overdue' : it.kind === 'visitSoon' || it.kind === 'visitOutcome' ? 'visit' : it.kind === 'uncalledNew' || it.kind === 'postVisitCall' ? 'call' : 'followUp'
  const doneEvents: DayEvent[] = doneItems.map((d) => ({
    id: d.kind === 'task' ? `done-${d.task.id}` : `done-${d.appointment.id}`, kind: 'done' as const, at: d.at,
    label: leadName(d.kind === 'task' ? d.task.leadId : d.appointment.leadId) ?? (d.kind === 'task' ? d.task.title : t(`catalogue:appointmentType.${d.appointment.type}`)),
  })).reverse()
  const openEvents: DayEvent[] = data.items.map((it) => ({
    id: itemKey(it), kind: kindOf(it), at: it.dueAt ?? now.toISOString(), label: String(it.params.name || it.params.title || ''), onClick: () => focusRow(`today-item-${itemKey(it)}`),
  }))
  const itemRefs = new Set(data.items.map((it) => it.ref.id))
  const apptEvents: DayEvent[] = data.appointments
    .filter((a) => !itemRefs.has(a.id) && a.status !== 'completed' && a.status !== 'noShow' && a.status !== 'cancelled')
    .map((a) => ({ id: `appt-${a.id}`, kind: a.type === 'phoneCall' || a.type === 'videoCall' ? 'call' : 'visit', at: a.start, label: leadName(a.leadId) ?? t(`catalogue:appointmentType.${a.type}`), onClick: () => scrollTo('today-appts') }))
  const timelineEvents = [...doneEvents, ...openEvents, ...apptEvents]
  const firstOverdue = data.items.find((it) => it.overdue)
  const rank = data.rank
  // the command box example uses a lead from the executive's own list
  const exampleName = first || firstName(ownOpen[0]?.name ?? '')

  return (
    <div className="flex flex-col gap-6" data-testid="today-executive">
      <TodayBanner
        greeting={t(`greeting.${greetingKey(now)}`, { name: firstName(user.name) })}
        sub={<>
          <span>{new Intl.DateTimeFormat(i18n.language === 'ta' ? 'ta-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(now)}</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-foreground">{t('v2.banner.toActOn', { count: data.items.length })}</span>
          <LiveDot label={t('v2.banner.live')} />
        </>}
        brief={<>
          {t(brief.summary.key, {
            ...brief.summary.params,
            visits: t('brief.exec.n.visits', { count: facts.visits }),
            followUps: t('brief.exec.n.followUps', { count: facts.followUps }),
            newLeads: t('brief.exec.n.newLeads', { count: facts.newLeads }),
          })}{' '}
          {brief.start && <strong className="font-semibold">{t(brief.start.key, brief.start.params)}{' '}{reason}.</strong>}
          <DemoAIBadge mode="simulated" className="ml-2 align-middle" />
        </>}
        actions={<>
          <Button asChild variant="secondary" className="rounded-full"><Link to={`${paths.leads()}?add=1`} data-testid="today-new-lead"><UserPlus className="text-primary" />{t('v2.hero.newLead')}</Link></Button>
          <Button className="rounded-full" onClick={() => askAssistant("Show today's pending tasks")} data-testid="today-plan-day"><Sparkles />{t('v2.hero.planDay')}</Button>
        </>}
        stats={<InlineStats stats={[
          { key: 'visits', icon: CalendarDays, tone: 'warning', value: facts.visits, label: t('v2.stats.visits', { count: facts.visits }),
            context: nextAppt ? t('v2.stats.nextVisit', { name: nextApptLead?.name ?? t(`catalogue:appointmentType.${nextAppt.type}`), time: fmtTime(nextAppt.start, i18n.language) }) : t('v2.stats.noVisitLeft'),
            onClick: () => scrollTo('today-appts'), testId: 'hero-visits' },
          { key: 'overdue', icon: Clock, tone: 'danger', value: facts.overdue, label: t('v2.stats.overdue'),
            context: firstOverdue ? t('v2.stats.overdueFirst', { name: firstName(String(firstOverdue.params.name || firstOverdue.params.title || '')) }) : t('v2.stats.nothingLate'),
            onClick: () => scrollTo('today-priorities'), testId: 'hero-overdue' },
          { key: 'streak', icon: Flame, tone: 'success', value: data.streak, label: t('v2.stats.streak'),
            context: data.streak ? t('v2.stats.streakOn') : t('v2.stats.streakStart'), onClick: () => navigate(paths.reports('activity')), testId: 'hero-streak' },
          { key: 'rank', icon: Trophy, tone: 'primary', value: rank ? `#${rank.rank}` : '—', label: t('v2.stats.rank'),
            context: rank ? t('v2.stats.rankOf', { of: rank.of }) : t('v2.stats.noRank'), onClick: () => navigate(paths.reports()), testId: 'hero-rank' },
        ]} />}
        timeline={<DayTimeline events={timelineEvents} now={now} next={nextAppt ? t('v2.timeline.next', { name: nextApptLead?.name ?? t(`catalogue:appointmentType.${nextAppt.type}`), time: fmtTime(nextAppt.start, i18n.language) }) : undefined} />}
        side={
          <TodaySidePanel
            className="hero-primary gap-3 rounded-none shadow-none md:p-5" testId="today-your-day" eyebrow={t('v2.yourDay.title')}
            badge={facts.overdue > 0 ? <HeroPill>{t('v2.yourDay.overdue', { count: facts.overdue })}</HeroPill> : undefined}
          >
            <p className="flex items-baseline gap-2">
              <span className="text-4xl leading-none font-[650] tabular-nums">{done}</span>
              <span className="text-sm text-hero-muted">{t('v2.yourDay.done', { count: total })}</span>
            </p>
            <DayRoad stops={[...doneEvents, ...openEvents]} label={t('v2.yourDay.progress', { done, total })} />
            {top ? (
              <div className="mt-auto flex items-center gap-3 rounded-xl bg-hero-raised p-4">
                <button type="button" onClick={() => focusRow(`today-item-${itemKey(top)}`)} className="min-w-0 flex-1 rounded-md text-left focus-visible:ring-2 focus-visible:ring-hero-accent focus-visible:outline-none">
                  <span className="block truncate text-meta text-hero-muted">
                    {[t('v2.yourDay.startHere'), t(`v2.kind.${top.kind}`), topLead ? t(`catalogue:temperature.${topLead.temperatureOverride ?? data.scores.get(topLead.id)?.temperature ?? 'warm'}`) : ''].filter(Boolean).join(' · ')}
                  </span>
                  <span className="block truncate text-base font-semibold">{String(top.params.name || top.params.title || '')}</span>
                  <span className="block truncate text-meta text-hero-muted">{reason}</span>
                </button>
                {topLead?.phone && (
                  <a href={telLink(topLead.phone)} aria-label={t('actions.callTip', { name: topLead.name })} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-hero-accent text-hero-accent-foreground transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-hero-accent focus-visible:ring-offset-2 focus-visible:ring-offset-hero focus-visible:outline-none" data-testid="today-start-call">
                    <Phone className="size-4" aria-hidden="true" />
                  </a>
                )}
              </div>
            ) : (
              <div className="mt-auto flex items-center gap-3 rounded-xl bg-hero-raised p-4" data-testid="today-all-clear">
                <div className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-meta text-hero-muted"><PartyPopper className="size-3.5" aria-hidden="true" />{t('v2.yourDay.caughtUp')}</span>
                  {nextAppt ? (
                    <>
                      <span className="block truncate text-base font-semibold">{nextApptLead?.name ?? t(`catalogue:appointmentType.${nextAppt.type}`)}</span>
                      <span className="block truncate text-meta text-hero-muted">{t('v2.yourDay.nextAppt', { type: t(`catalogue:appointmentType.${nextAppt.type}`), time: fmtTime(nextAppt.start, i18n.language) })}</span>
                    </>
                  ) : pick ? (
                    <>
                      <span className="block truncate text-base font-semibold">{pick.lead.name}</span>
                      <span className="block truncate text-meta text-hero-muted">{pick.matches ? t('v2.yourDay.workLead', { count: pick.matches }) : t('v2.yourDay.workLeadNoMatch')}</span>
                    </>
                  ) : (
                    <span className="block text-sm">{t('v2.yourDay.allClear')}</span>
                  )}
                </div>
                {nextAppt ? (
                  <Link to={paths.appointment(nextAppt.id)} aria-label={t('v2.yourDay.openAppt')} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-hero-accent text-hero-accent-foreground transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-hero-accent focus-visible:ring-offset-2 focus-visible:ring-offset-hero focus-visible:outline-none">
                    <CalendarDays className="size-4" aria-hidden="true" />
                  </Link>
                ) : pick ? (
                  pick.lead.phone ? (
                    <a href={telLink(pick.lead.phone)} aria-label={t('actions.callTip', { name: pick.lead.name })} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-hero-accent text-hero-accent-foreground transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-hero-accent focus-visible:ring-offset-2 focus-visible:ring-offset-hero focus-visible:outline-none" data-testid="today-start-call">
                      <Phone className="size-4" aria-hidden="true" />
                    </a>
                  ) : (
                    <Link to={paths.lead(pick.lead.id)} aria-label={pick.lead.name} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-hero-accent text-hero-accent-foreground transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-hero-accent focus-visible:ring-offset-2 focus-visible:ring-offset-hero focus-visible:outline-none">
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  )
                ) : (
                  <Link to={paths.pipeline()} aria-label={t('v2.yourDay.openPipeline')} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-hero-accent text-hero-accent-foreground transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-hero-accent focus-visible:ring-offset-2 focus-visible:ring-offset-hero focus-visible:outline-none">
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            )}
            </TodaySidePanel>
        }
      />

      <section aria-label={t('v2.command.execTitle')} className="rounded-2xl border bg-card p-3 shadow-card md:p-4">
        <AIQuickCommand bare suggestions={suggestions} placeholder={exampleName ? t('v2.command.execPlaceholder', { name: exampleName }) : t('v2.command.execPlaceholderPlain')} />
      </section>

      {/* two independent columns from lg (the shorter follows the scroll); below lg one list in the order priorities,
          appointments, targets, then the rest (DS §14 rule 4) */}
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:items-start">
        <div ref={colLeft.ref} style={colLeft.style} className={cn('flex min-w-0 flex-col gap-6 max-lg:contents lg:col-span-7', STICKY_COLUMN.lg)}>
          <div className="order-1 min-w-0">
            <PriorityList items={data.items} done={doneItems} db={db} scores={data.scores} now={now} />
          </div>
          <div className="order-5 min-w-0">
            <LeadSections data={data} db={db} now={now} />
          </div>
          {data.visitedNotBooked.length > 0 && (
            <div className="order-6 min-w-0">
              <VisitedStrip items={data.visitedNotBooked} db={db} />
            </div>
          )}
        </div>
        <div ref={colRight.ref} style={colRight.style} className={cn('flex min-w-0 flex-col gap-6 max-lg:contents lg:col-span-5', STICKY_COLUMN.lg)}>
          <div id="today-appts" className="order-2 min-w-0 scroll-mt-24">
            <AppointmentsTimeline appointments={data.appointments} db={db} now={now} title={t('appointments.title')} description={t('appointments.subtitle', { count: data.appointments.length })} />
          </div>
          <div className="order-3 min-w-0"><TargetsCard data={data} now={now} /></div>
          <div className="order-7 min-w-0"><MatchesCard matches={data.matches} db={db} /></div>
          <div className="order-8 min-w-0"><ModuleAssistant module="insights" scope="personal" /></div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        <PipelineCard leads={open} hot={data.hot.length} />
        <ClientMotionCard clients={clients} db={db} now={now} />
        <SpotlightCard leads={ownOpen} scores={data.scores} db={db} now={now} />
      </div>
    </div>
  )
}
