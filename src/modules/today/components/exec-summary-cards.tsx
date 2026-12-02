/**
 * The bottom row of the Sales Executive Today: My pipeline (open leads by stage), Assigned client motion (each assigned
 * client's status, next to-do and a one-click next step) and Spotlight (the top three leads by
 * property match, with Previous / Next). All from the executive's own records.
 */
import { useMemo, useState } from 'react'
import { ArrowRight, Building2, CalendarClock, ChevronLeft, ChevronRight, Home, MapPin, MessageCircle, Phone, Wallet } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { paths } from '@/app/paths'
import { CLIENT_STATUS_TONE } from '@/components/domain/client-status-pill'
import { TemperaturePill } from '@/components/domain/lead-pills'
import { ToneBadge } from '@/components/shared/badges'
import { toastError, toastUndo } from '@/components/shared/undo-toast'
import { Button } from '@/components/ui/button'
import type { Client, DB, Lead } from '@/domain/types'
import { usePermission } from '@/hooks/use-permission'
import { inrRange, inrShort } from '@/lib/format'
import { CLIENT_FLOW, flowStep } from '@/lib/client-journey'
import { configLabel } from '@/lib/matching'
import { readiness, type ReadinessBand } from '@/lib/qualification'
import type { LeadScore } from '@/lib/scoring'
import { stageTone, type Tone } from '@/lib/tones'
import { cn } from '@/lib/utils'
import { telLink, waLink } from '@/lib/whatsapp'
import { changeClientStatus } from '@/services/clients'
import { clientMotion, pipelineByStage, spotlightLeads } from '../lib/exec-summary'
import { BarRow, SummaryCard } from './today-layout'

export function PipelineCard({ leads, hot }: { leads: Lead[]; hot: number }) {
  const { t } = useTranslation(['today', 'catalogue'])
  const rows = pipelineByStage(leads)
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <SummaryCard eyebrow={t('today:v2.pipeline.eyebrow')} link={{ to: paths.pipeline(), label: t('today:v2.pipeline.board') }} testId="today-pipeline">
      <p className="flex items-baseline gap-2">
        <span className="text-4xl leading-none font-[650] tabular-nums">{leads.length}</span>
        <span className="text-sm text-muted-foreground">{t('today:v2.pipeline.open', { count: leads.length })}{hot > 0 && <> · <span className="font-semibold text-hot">{t('today:v2.pipeline.hot', { count: hot })}</span></>}</span>
      </p>
      <ul className="flex flex-col gap-2.5">
        {rows.map((r) => <BarRow key={r.stage} label={t(`catalogue:stageShort.${r.stage}`)} value={r.count} max={max} barClass={stageTone[r.stage].solid} />)}
      </ul>
    </SummaryCard>
  )
}

/** Days without an update after which a client in progress is flagged. */
const STALE_CLIENT_DAYS = 7

/** The clients assigned to the executive (as the Clients page lists them): name and status, property, next to-do, days
 * without an update, and one click to move a client to the next step (with undo). Up to three; in-progress clients
 * left longest first. */
export function ClientMotionCard({ clients, db, now }: { clients: Client[]; db: DB; now: Date }) {
  const { t } = useTranslation(['today', 'clients'])
  const { can } = usePermission()
  const rows = clientMotion(clients, now).slice(0, 3)
  const move = (c: Client, status: Client['status']) => {
    try {
      const r = changeClientStatus(c.id, status)
      toastUndo(t('today:v2.clients.moved', { name: c.name, status: t(`clients:status.${status}`) }), r.undoToken)
    } catch (e) { toastError(e) }
  }
  return (
    <SummaryCard eyebrow={t('today:v2.clients.eyebrow')} link={{ to: paths.clients(), label: t('today:v2.clients.all') }} testId="today-client-motion">
      {rows.length === 0 ? (
        <p className="rounded-lg bg-muted/50 px-3 py-4 text-center text-sm text-muted-foreground">{t('today:v2.clients.none')}</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {rows.map(({ client: c, idleDays, todo, next }) => {
            const prop = db.properties.find((p) => p.id === c.propertyId)
            return (
              <li key={c.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0" data-testid="client-motion-row">
                <div className="flex items-center justify-between gap-3">
                  <Link to={paths.client(c.id)} className="min-w-0 truncate text-sm font-semibold hover:underline">{c.name}</Link>
                  <span className="flex shrink-0 items-center gap-1.5 text-meta font-medium" data-testid="client-motion-status">
                    <JourneyDots status={c.status} />
                    {t(`clients:status.${c.status}`)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-meta text-muted-foreground">{[prop?.title, c.dealValue ? inrShort(c.dealValue) : ''].filter(Boolean).join(' · ')}</p>
                    {next && (
                      <p className="truncate text-meta text-muted-foreground">
                        {todo && <span className="font-medium text-foreground">{t(`clients:todo.${todo}`)} · </span>}
                        <span className={cn(idleDays >= STALE_CLIENT_DAYS && 'font-medium text-warning')}>{idleDays === 0 ? t('today:v2.clients.updatedToday') : t('today:v2.clients.idle', { count: idleDays })}</span>
                      </p>
                    )}
                  </div>
                  {next && can('client.edit', c) && (
                    <Button size="sm" variant="ghost" className="shrink-0 rounded-full bg-primary-soft px-3 text-primary hover:bg-primary hover:text-primary-foreground" onClick={() => move(c, next)} title={t('clients:journey.moveTo', { status: t(`clients:status.${next}`) })} aria-label={t('clients:journey.moveTo', { status: t(`clients:status.${next}`) })} data-testid="client-motion-next">
                      {t(`clients:status.${next}`)}<ArrowRight />
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </SummaryCard>
  )
}

/** The five steps after booking as dots, filled up to the client's step (all faded when cancelled). */
function JourneyDots({ status }: { status: Client['status'] }) {
  const { t } = useTranslation('clients')
  const step = flowStep(status)
  return (
    <span role="img" aria-label={t('journey.aria', { step: step + 1, total: CLIENT_FLOW.length, status: t(`status.${status}`) })} className="flex gap-0.5">
      {CLIENT_FLOW.map((s, i) => (
        <span key={s} className={cn('size-1.5 rounded-full', status === 'cancelled' ? 'bg-danger/30' : i <= step ? CLIENT_STATUS_TONE[status].solid : 'bg-muted-foreground/30')} />
      ))}
    </span>
  )
}

const READY_TONE: Record<ReadinessBand, Tone> = { high: 'success', qualified: 'primary', developing: 'warning', early: 'neutral' }

/** The executive's top three leads by property match, one at a time with Previous / Next: the key requirements, how
 * many properties match (opens Matching) and the best one, and call / WhatsApp. Only leads the executive owns. */
export function SpotlightCard({ leads, scores, db, now }: { leads: Lead[]; scores: Map<string, LeadScore>; db: DB; now: Date }) {
  const { t } = useTranslation(['today', 'catalogue', 'leads', 'domain'])
  const rows = useMemo(() => spotlightLeads(leads, db, now), [leads, db, now])
  const [at, setAt] = useState(0)
  const i = Math.min(at, Math.max(0, rows.length - 1))
  const row = rows[i]
  if (!row) {
    return (
      <SummaryCard eyebrow={t('today:v2.spotlight.eyebrow')} testId="today-spotlight">
        <p className="rounded-lg bg-muted/50 px-3 py-4 text-center text-sm text-muted-foreground">{t('today:v2.spotlight.none')}</p>
      </SummaryCard>
    )
  }
  const { lead, matches, best } = row
  const q = lead.requirement
  const score = scores.get(lead.id)
  // the same readiness as the lead page's Qualification card (0–100)
  const ready = readiness(lead, { properties: db.properties, settings: db.settings, now })
  const what = [q.configurations.map(configLabel).join(' / '), q.propertyTypes.map((p) => t(`catalogue:propertyType.${p}`)).join(', ')].filter(Boolean).join(' ')
  const budget = q.budgetMax || q.budgetMin ? inrRange(q.budgetMin, q.budgetMax, { upTo: t('domain:lead.upTo'), from: t('domain:lead.from') }) : ''
  const where = (q.localities.length ? q.localities.slice(0, 2).join(', ') : q.cities.join(', '))
  const reqs = [
    { key: 'type', icon: Home, value: what },
    { key: 'budget', icon: Wallet, value: budget },
    { key: 'location', icon: MapPin, value: where },
    { key: 'possession', icon: CalendarClock, value: q.possession && q.possession !== 'any' ? t(`catalogue:possession.${q.possession}`) : '' },
  ] as const
  const nav = rows.length > 1 && (
    <div className="flex shrink-0 items-center gap-1">
      <Button size="icon-sm" variant="ghost" onClick={() => setAt(i - 1)} disabled={i === 0} aria-label={t('today:v2.spotlight.prev')} data-testid="spotlight-prev"><ChevronLeft /></Button>
      <span className="text-meta tabular-nums text-muted-foreground" data-testid="spotlight-pos">{t('today:v2.spotlight.pos', { i: i + 1, n: rows.length })}</span>
      <Button size="icon-sm" variant="ghost" onClick={() => setAt(i + 1)} disabled={i === rows.length - 1} aria-label={t('today:v2.spotlight.nextLead')} data-testid="spotlight-next"><ChevronRight /></Button>
    </div>
  )
  return (
    <SummaryCard eyebrow={t('today:v2.spotlight.eyebrow')} action={nav} testId="today-spotlight">
      <div className="-mt-1 flex items-start justify-between gap-2" aria-live="polite">
        <div className="min-w-0">
          <Link to={paths.lead(lead.id)} className="block truncate text-xl font-semibold hover:underline" data-testid="spotlight-name">{lead.name}</Link>
          <p className="truncate text-meta text-muted-foreground">{t(`catalogue:stage.${lead.stage}`)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <ToneBadge tone={READY_TONE[ready.band]} title={t('today:v2.spotlight.readinessTip', { score: ready.total })} data-testid="spotlight-readiness">
            {t('today:v2.spotlight.readiness', { score: ready.total })}
          </ToneBadge>
          {score && <TemperaturePill value={lead.temperatureOverride ?? score.temperature} />}
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        {reqs.map((r) => (
          <div key={r.key} className="min-w-0 rounded-lg bg-muted/50 px-3 py-2">
            <dt className="flex items-center gap-1 text-micro text-muted-foreground"><r.icon className="size-3" aria-hidden="true" />{t(`today:v2.spotlight.req.${r.key}`)}</dt>
            <dd className="truncate text-sm font-semibold" title={r.value || undefined}>{r.value || '—'}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-0.5 text-sm">
        {matches > 0 ? (
          <Link to={paths.matching({ lead: lead.id })} className="inline-flex items-center gap-1.5 self-start font-semibold text-primary hover:underline" data-testid="spotlight-matches">
            <Building2 className="size-4" aria-hidden="true" />{t('leads:matchCount.full', { count: matches })}
          </Link>
        ) : (
          <p className="inline-flex items-center gap-1.5 text-muted-foreground" data-testid="spotlight-matches"><Building2 className="size-4" aria-hidden="true" />{t('today:v2.spotlight.noMatch')}</p>
        )}
        {best && <p className="truncate text-meta text-muted-foreground">{t('today:v2.spotlight.best', { title: best.property.title, score: best.score })}</p>}
      </div>
      <div className="mt-auto grid grid-cols-2 gap-2">
        {lead.phone ? <Button asChild><a href={telLink(lead.phone)}><Phone />{t('today:v2.spotlight.call')}</a></Button> : <Button disabled><Phone />{t('today:v2.spotlight.call')}</Button>}
        {lead.phone ? <Button asChild variant="secondary"><a href={waLink(lead.phone)} target="_blank" rel="noopener noreferrer"><MessageCircle />{t('today:v2.spotlight.message')}</a></Button> : <Button variant="secondary" disabled><MessageCircle />{t('today:v2.spotlight.message')}</Button>}
      </div>
    </SummaryCard>
  )
}
