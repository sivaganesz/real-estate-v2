/**
 * The numbers behind the Pipeline summary row (owner's pick, concept P1): bookings in a period (value, count,
 * change against the period before, who, the running total for the step chart), losses in the last 90 days (value,
 * who, the top reason and the furthest stage each lead reached), and the weakest step of the funnel. Pure: no React, no store.
 */
import { STAGE_RANK } from '@/domain/catalogue'
import type { ID, Lead, PipelineStageKey } from '@/domain/types'
import type { StageAnalytics } from './pipeline'

const DAY = 86_400_000

/** Where a lost lead got to before it was lost, in five steps (visits and the booking stages are grouped). */
export const LOST_STEPS = ['new', 'contacted', 'qualified', 'visit', 'negotiation'] as const
export type LostStep = (typeof LOST_STEPS)[number]
const stepOf = (s: PipelineStageKey): LostStep =>
  s === 'new' ? 'new' : s === 'contacted' ? 'contacted' : s === 'qualified' ? 'qualified' : s === 'siteVisitScheduled' || s === 'siteVisitDone' ? 'visit' : 'negotiation'

/** The furthest open stage a lead reached (its history, ignoring Lost). */
export function furthestStage(l: Pick<Lead, 'stage' | 'stageHistory'>): PipelineStageKey {
  const seen = [...(l.stageHistory ?? []).map((h) => h.stage), l.stage].filter((s) => s !== 'lost')
  return seen.reduce<PipelineStageKey>((best, s) => (STAGE_RANK[s] > STAGE_RANK[best] ? s : best), 'new')
}

type Value = (l: Lead) => number

export type BookedPeriod = 30 | 90 | 'all'

/** Bookings in a period (30 or 90 days, or all time): value, count, average, change against the period before (not
 * for all time), who booked, the running total for the step chart, and the most recent booking of all (for when the
 * period is empty). */
export function bookedWindow(leads: Lead[], now: Date, value: Value, period: BookedPeriod = 30) {
  const at = (l: Lead) => (l.deal?.bookedAt ? new Date(l.deal.bookedAt).getTime() : NaN)
  const isBooked = (l: Lead) => (l.stage === 'booked' || l.stage === 'converted') && at(l) <= now.getTime()
  const all = leads.filter(isBooked).sort((p, q) => at(p) - at(q))
  const end = now.getTime()
  const since = period === 'all' ? Math.min(end - 30 * DAY, ...all.map(at)) : end - period * DAY
  const span = Math.max(DAY, end - since)
  const list = all.filter((l) => at(l) >= since)
  const prev = period === 'all' ? null : all.filter((l) => at(l) >= since - period * DAY && at(l) < since).length
  const total = list.reduce((n, l) => n + value(l), 0)
  // the running total after each booking, as (0–1 of the period, value so far) for the step chart
  let run = 0
  const steps = list.map((l) => { run += value(l); return { x: (at(l) - since) / span, y: run } })
  const lastLead = all.at(-1)
  return {
    value: total, count: list.length, avg: list.length ? Math.round(total / list.length) : 0,
    /** Of those bookings, how many have since moved on to Won (the stage bar counts them under Won, not Booked). */
    nowWon: list.filter((l) => l.stage === 'converted').length,
    change: prev === null ? null : list.length - prev, owners: [...new Set(list.map((l) => l.ownerId).filter((x): x is ID => !!x))], steps,
    since: new Date(since).toISOString(),
    last: lastLead ? { name: lastLead.name, daysAgo: Math.floor((end - at(lastLead)) / DAY), value: value(lastLead) } : null,
  }
}

export function lostWindow(leads: Lead[], now: Date, value: Value, days = 90) {
  const since = now.getTime() - days * DAY
  const list = leads.filter((l) => l.stage === 'lost' && l.lost?.at && new Date(l.lost.at).getTime() >= since)
  const where = Object.fromEntries(LOST_STEPS.map((s) => [s, 0])) as Record<LostStep, number>
  for (const l of list) where[stepOf(furthestStage(l))]++
  const reasons = new Map<string, number>()
  for (const l of list) if (l.lost) reasons.set(l.lost.reason, (reasons.get(l.lost.reason) ?? 0) + 1)
  const topReason = [...reasons.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
  return {
    value: list.reduce((n, l) => n + value(l), 0), count: list.length,
    owners: [...new Set(list.map((l) => l.ownerId).filter((x): x is ID => !!x))], where, topReason,
  }
}

/** The step that loses the most leads: the stage with the highest drop-off, and the stage after it. */
export function weakestStep(rows: StageAnalytics[]): { from: PipelineStageKey; to: PipelineStageKey; pct: number } | null {
  let best: { from: PipelineStageKey; to: PipelineStageKey; pct: number } | null = null
  for (let i = 0; i < rows.length - 1; i++) {
    const r = rows[i]
    if (r.dropOffPct == null || r.reached === 0 || r.stage === 'lost' || rows[i + 1].stage === 'lost') continue
    if (!best || r.dropOffPct > best.pct) best = { from: r.stage, to: rows[i + 1].stage, pct: r.dropOffPct }
  }
  return best
}
