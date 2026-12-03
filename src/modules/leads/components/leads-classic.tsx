/**
 * The Classic view of the Leads list (the "Today design" button): the leads on the left, grouped by who to call now
 * (lib/focus groups, then "Other leads" for open leads the groups leave out, then "Closed"), and the selected lead's
 * profile card on the right. The first lead is selected automatically. From lg up a row selects; below lg there is no
 * room for the card, so a row opens the lead page instead.
 */
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowUpRight, Building2, ClipboardList, Flame, MessageCircle, Phone, SendHorizontal, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { useAISelection } from '@/ai/context'
import { paths } from '@/app/paths'
import { askAssistant } from '@/components/ai/chat-store'
import { VoiceButton } from '@/components/ai/voice-button'
import { StagePill, StageText } from '@/components/domain/lead-pills'
import { ScoreRing } from '@/components/shared/progress-ring'
import { UserAvatar } from '@/components/shared/user-avatar'
import { Button } from '@/components/ui/button'
import type { Classification, Lead } from '@/domain/types'
import { useWholeDb } from '@/hooks/use-db'
import { useMediaQuery } from '@/hooks/use-media-query'
import { STICKY_COLUMN, useStickyColumn } from '@/hooks/use-sticky-column'
import { usePermission } from '@/hooks/use-permission'
import { localDay } from '@/lib/dates'
import { isActive } from '@/lib/lead-queries'
import { firstName, fmtDate, fmtTime, inrRange, inrShort, num } from '@/lib/format'
import { configLabel, propertiesForLead } from '@/lib/matching'
import { telLink } from '@/lib/phone'
import { coverPhoto } from '@/lib/property'
import { TONE, matchTone, stageTone, temperatureTone, type Tone } from '@/lib/tones'
import { cn } from '@/lib/utils'
import { waLink } from '@/lib/whatsapp'
import { logContact } from '@/services/activities'
import { groupFocus, type FocusGroup } from '../lib/focus'
import { useLeadDialogs } from './lead-dialogs-context'
import { LeadMatchCount } from './lead-match-count'
import type { LeadRow } from './use-lead-items'

type Group = FocusGroup | 'other' | 'closed'
const GROUPS: { key: Group; tone: Tone }[] = [
  { key: 'overdue', tone: 'danger' },
  { key: 'uncontacted', tone: 'warning' },
  { key: 'dueToday', tone: 'primary' },
  { key: 'hotNoVisit', tone: 'hot' },
  { key: 'noFollowUp', tone: 'neutral' },
  { key: 'upcoming', tone: 'info' },
  { key: 'other', tone: 'neutral' },
  { key: 'closed', tone: 'neutral' },
]

/** The classification a viewer may see: HNI labels only with lead.viewHni (as on the lead page). */
function useClsLabel() {
  const { t } = useTranslation('catalogue')
  const { scope } = usePermission()
  const seeHni = scope('lead.viewHni') !== false
  return (cls: Classification) => t(`classification.${!seeHni && (cls === 'potentialHni' || cls === 'verifiedHni') ? 'highValue' : cls}`)
}

const budgetOf = (lead: Lead, words: { upTo: string; from: string }) => {
  const q = lead.requirement
  return q.budgetMax || q.budgetMin ? inrRange(q.budgetMin, q.budgetMax, words) : null
}
const placeOf = (lead: Lead) => {
  const q = lead.requirement
  return (q.localities.length ? q.localities : q.cities).slice(0, 2).join(' / ')
}

export function LeadsClassic({ rows, now, empty }: { rows: LeadRow[]; now: Date; empty: ReactNode }) {
  const { t } = useTranslation(['leads', 'catalogue', 'domain'])
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const navigate = useNavigate()
  const clsLabel = useClsLabel()
  // the list and the profile card end at different heights: the shorter follows the scroll (lg up)
  const colList = useStickyColumn()
  const colCard = useStickyColumn()
  const groups = useMemo(() => {
    const g: Record<Group, LeadRow[]> = { ...groupFocus(rows, now), other: [], closed: [] }
    const placed = new Set(Object.values(g).flat().map((r) => r.lead.id))
    // the focus groups cover open leads only: keep every row of the current tab and filters visible
    const rest = rows.filter((r) => !placed.has(r.lead.id))
    g.other = rest.filter((r) => isActive(r.lead))
    g.closed = rest.filter((r) => !isActive(r.lead))
    return GROUPS.filter((x) => g[x.key].length).map((x) => ({ ...x, rows: g[x.key] }))
  }, [rows, now])
  const ordered = useMemo(() => groups.flatMap((g) => g.rows), [groups])
  const [picked, setPicked] = useState<string | null>(null)
  // the first lead is selected until the user picks one; a pick that leaves the list (filters, tab) falls back too
  const selected = ordered.find((r) => r.lead.id === picked) ?? ordered[0]

  if (!rows.length) return <div className="rounded-lg border bg-card shadow-card">{empty}</div>

  const words = { upTo: t('domain:lead.upTo'), from: t('domain:lead.from') }
  const today = localDay(now)
  const followUp = (r: LeadRow) => {
    if (!isActive(r.lead)) return null // closed leads have nothing to follow up
    if (!r.nextFollowUpAt) return <span className="font-medium text-warning">{t('leads:classic.noFollowUp')}</span>
    if (r.nextFollowUpAt < now.toISOString()) return <span className="font-medium text-danger">{t('leads:list.overdueSince', { date: fmtDate(r.nextFollowUpAt) })}</span>
    if (localDay(r.nextFollowUpAt) === today) return <span className="font-medium text-warning">{t('leads:list.todayAt', { time: fmtTime(r.nextFollowUpAt) })}</span>
    return <span className="text-muted-foreground">{fmtDate(r.nextFollowUpAt)}</span>
  }

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px] 2xl:grid-cols-[minmax(0,1fr)_420px]" data-testid="leads-classic">
      <div ref={colList.ref} style={colList.style} className={cn('min-w-0 overflow-hidden rounded-lg border bg-card shadow-card', STICKY_COLUMN.lg)}>
        {groups.map((g) => (
          <section key={g.key} aria-labelledby={`classic-${g.key}`}>
            <h2 id={`classic-${g.key}`} className="flex items-center gap-2 border-b bg-muted/40 px-4 py-2 text-caption font-semibold tracking-[0.06em] text-muted-foreground uppercase [:lang(ta)_&]:tracking-normal [:lang(ta)_&]:normal-case">
              <span aria-hidden="true" className={cn('size-1.5 rounded-full', TONE[g.tone].solid)} />
              {g.key === 'other' ? t('leads:classic.other') : g.key === 'closed' ? t('leads:tabs.closed') : t(`leads:focus.group.${g.key}.title`)}
              <span className="font-medium tabular-nums">{g.rows.length}</span>
            </h2>
            <ul>
              {g.rows.map((r) => {
                const l = r.lead
                const q = l.requirement
                const isSel = isDesktop && selected?.lead.id === l.id
                const meta = [
                  q.propertyTypes.map((x) => t(`catalogue:propertyType.${x}`)).join(' / '),
                  placeOf(l),
                  q.areaMinSqft ? t('domain:property.area', { area: num(q.areaMinSqft) }) : '',
                  q.configurations.map(configLabel).join(' / '),
                  budgetOf(l, words) ?? '',
                  clsLabel(r.cls),
                ].filter(Boolean).join(' · ')
                return (
                  <li key={l.id} className="border-b last:border-b-0">
                    <button
                      type="button"
                      onClick={() => (isDesktop ? setPicked(l.id) : navigate(paths.lead(l.id)))}
                      aria-current={isSel ? 'true' : undefined}
                      data-testid="classic-row"
                      className={cn(
                        'relative flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-(--dur-fast) hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                        isSel && 'bg-primary-soft/40 hover:bg-primary-soft/50',
                      )}
                    >
                      {isSel && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-primary" />}
                      <UserAvatar name={l.name} size="md" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-base font-medium">
                          <span className="truncate">{l.name}</span>
                          {r.temperature === 'hot' && <Flame className="size-3.5 shrink-0 text-hot" aria-label={t('catalogue:temperature.hot')} />}
                          {r.matches !== null && <LeadMatchCount lead={l} count={r.matches} link={false} className="ml-1 sm:hidden" />}
                        </span>
                        <span className="block truncate text-meta text-muted-foreground">{meta || t('domain:lead.noRequirement')}</span>
                      </span>
                      {/* fixed slot: the matches count lines up down the list whatever the name length */}
                      <span className="hidden w-24 shrink-0 sm:flex">{r.matches !== null && <LeadMatchCount lead={l} count={r.matches} link={false} label />}</span>
                      <span className="flex w-36 shrink-0 flex-col items-end gap-1 text-right text-meta">
                        {/* the dot sits inline, so it stays next to the first word when the status wraps */}
                        <span className="text-foreground">
                          <span aria-hidden="true" className={cn('mr-1.5 inline-block size-1.5 rounded-full align-middle', stageTone[l.stage].solid)} />
                          <StageText stage={l.stage} clientId={l.clientId} />
                        </span>
                        <span className="tabular-nums">{followUp(r)}</span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
      {isDesktop && selected && <div ref={colCard.ref} style={colCard.style} className={STICKY_COLUMN.lg}><LeadProfileCard key={selected.lead.id} row={selected} now={now} /></div>}
    </div>
  )
}

/** The selected lead at a glance: actions, the next step, the key facts and the best matches, and an AI box. */
export function LeadProfileCard({ row: r, now }: { row: LeadRow; now: Date }) {
  const { t, i18n } = useTranslation(['leads', 'catalogue', 'domain', 'matching'])
  const db = useWholeDb()
  const { can } = usePermission()
  const dialogs = useLeadDialogs()
  const clsLabel = useClsLabel()
  const [text, setText] = useState('')
  const l = r.lead
  const q = l.requirement
  const edit = can('lead.edit', l)
  useAISelection({ kind: 'lead', id: l.id })

  const task = useMemo(() => db.tasks.filter((x) => x.leadId === l.id && x.status === 'open').sort((a, b) => a.dueAt.localeCompare(b.dueAt))[0], [db.tasks, l.id])
  const matches = useMemo(() => propertiesForLead(l, db.properties, db.settings, now), [l, db.properties, db.settings, now])
  const words = { upTo: t('domain:lead.upTo'), from: t('domain:lead.from') }
  const when = task
    ? task.dueAt < now.toISOString()
      ? t('leads:list.overdueSince', { date: fmtDate(task.dueAt, i18n.language) })
      : localDay(task.dueAt) === localDay(now)
        ? t('leads:list.todayAt', { time: fmtTime(task.dueAt, i18n.language) })
        : `${fmtDate(task.dueAt, i18n.language)} · ${fmtTime(task.dueAt, i18n.language)}`
    : null
  const ask = (e: FormEvent) => {
    e.preventDefault()
    if (text.trim()) askAssistant(text.trim())
    setText('')
  }

  return (
    <aside aria-label={t('leads:classic.profile', { name: l.name })} data-testid="lead-profile-card" className="flex flex-col gap-4 rounded-lg border bg-card p-4 shadow-card md:p-5">
      <header className="flex items-start gap-3">
        <UserAvatar name={l.name} size="lg" />
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-1.5 text-lg font-semibold">
            <span className="truncate">{l.name}</span>
            {r.temperature === 'hot' && <Flame className="size-4 shrink-0 text-hot" aria-label={t('catalogue:temperature.hot')} />}
          </h2>
          <p className="truncate text-meta text-muted-foreground">
            {[l.qualification.buyerPurpose ? t(`catalogue:buyerPurpose.${l.qualification.buyerPurpose}`) : '', clsLabel(r.cls), r.ownerName ?? ''].filter(Boolean).join(' · ')}
          </p>
          <StagePill stage={l.stage} clientId={l.clientId} className="mt-1.5" />
        </div>
        <Button asChild variant="secondary" size="sm" className="shrink-0">
          <Link to={paths.lead(l.id)} data-testid="profile-open">{t('leads:classic.open')}<ArrowUpRight /></Link>
        </Button>
      </header>

      <div className="grid grid-cols-3 gap-2">
        {l.phone ? (
          <Button asChild variant="secondary">
            <a href={telLink(l.phone)} onClick={() => edit && dialogs.open({ kind: 'log', leadId: l.id, channel: 'call' })}><Phone />{t('leads:actions.call')}</a>
          </Button>
        ) : <Button variant="secondary" disabled><Phone />{t('leads:actions.call')}</Button>}
        {l.phone ? (
          <Button asChild variant="secondary">
            <a href={waLink(l.phone)} target="_blank" rel="noopener noreferrer" onClick={() => { if (edit) logContact(l.id, { channel: 'whatsapp' }) }}><MessageCircle />{t('leads:actions.whatsapp')}</a>
          </Button>
        ) : <Button variant="secondary" disabled><MessageCircle />{t('leads:actions.whatsapp')}</Button>}
        <Button disabled={!edit} onClick={() => dialogs.open({ kind: 'log', leadId: l.id })} title={t('leads:actions.log')}>
          <ClipboardList /><span className="truncate">{t('leads:classic.log')}</span>
        </Button>
      </div>

      <section className="flex flex-col gap-1.5 rounded-lg border border-warning/40 bg-warning-soft/60 p-3.5" aria-label={t('leads:classic.nextStep')}>
        <p className="text-sm font-semibold text-warning">
          {t('leads:classic.nextStep')} · {task ? `${t(`catalogue:taskType.${task.type}`)} ${when}` : t('leads:classic.noFollowUp')}
        </p>
        {task && <p className="text-sm text-foreground">{task.title}</p>}
        {/* the AI line only when it adds something: not when it just repeats the open task above */}
        {r.next && !(task && r.next.targetId === task.id) && (
          <p className="flex items-start gap-2 text-sm text-foreground">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-ai" aria-hidden="true" />
            <span>{t(`leads:next.${r.next.key}`, r.next.params ?? {})}</span>
          </p>
        )}
      </section>

      <dl className="grid grid-cols-2 gap-2">
        <Fact label={t('leads:classic.budget')}>{budgetOf(l, words) ?? '—'}</Fact>
        <Fact label={t('leads:classic.ready')}>
          <span className="flex items-center gap-1.5"><ScoreRing score={r.score} size={22} label={t('domain:lead.score')} /><span className={temperatureTone[r.temperature].text}>{t(`catalogue:temperature.${r.temperature}`)}</span></span>
        </Fact>
        <Fact label={t('leads:classic.lookingFor')}>
          {[q.propertyTypes.map((x) => t(`catalogue:propertyType.${x}`)).join(' / '), q.configurations.map(configLabel).join(' / ')].filter(Boolean).join(' · ') || '—'}
        </Fact>
        <Fact label={t('leads:classic.where')}>{placeOf(l) || '—'}</Fact>
      </dl>

      <section aria-labelledby="profile-matches" className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h3 id="profile-matches" className="text-caption font-semibold tracking-[0.06em] text-muted-foreground uppercase [:lang(ta)_&]:tracking-normal [:lang(ta)_&]:normal-case">{t('leads:classic.matches')}</h3>
          {matches.length > 0 && <Link to={paths.matching({ lead: l.id })} className="text-meta font-medium text-primary hover:underline">{t('leads:classic.allMatches', { count: matches.length })}</Link>}
        </div>
        {matches.length === 0 ? (
          <p className="rounded-lg border border-dashed p-3 text-meta text-muted-foreground">{t('leads:classic.noMatches')}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {matches.slice(0, 3).map((m) => {
              const cover = coverPhoto(m.property)
              return (
                <li key={m.property.id}>
                  <Link to={paths.property(m.property.id)} className="flex items-center gap-3 rounded-lg border p-2 transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                    {cover
                      ? <img src={cover.url} alt="" className="h-11 w-14 shrink-0 rounded-md object-cover" />
                      : <span className="flex h-11 w-14 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary"><Building2 className="size-4" aria-hidden="true" /></span>}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{m.property.title}</span>
                      <span className="block truncate text-meta text-muted-foreground">{m.property.price ? inrShort(m.property.price) : t('domain:property.onRequest')} · {t(`matching:label.${m.label}`)}</span>
                    </span>
                    <span className={cn('text-base font-semibold tabular-nums', TONE[matchTone(m.score)].text)}>{Math.round(m.score)}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {can('ai.use') && (
        <form onSubmit={ask} className="flex items-center gap-2 rounded-lg border border-ai-border bg-card p-1.5 pl-3 focus-within:ring-2 focus-within:ring-ring">
          <Sparkles className="size-4 shrink-0 text-ai" aria-hidden="true" />
          <input
            value={text} onChange={(e) => setText(e.target.value)} data-testid="profile-ask"
            placeholder={t('leads:classic.askPlaceholder', { name: firstName(l.name) })} aria-label={t('leads:classic.askLabel', { name: l.name })}
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <VoiceButton size="icon-sm" onText={(s) => setText(s)} />
          <Button type="submit" variant="ai" size="icon-sm" disabled={!text.trim()} aria-label={t('leads:classic.askSend')}><SendHorizontal /></Button>
        </form>
      )}
    </aside>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg border px-3 py-2">
      <dt className="text-meta text-muted-foreground">{label}</dt>
      <dd className="truncate text-sm font-semibold">{children}</dd>
    </div>
  )
}
