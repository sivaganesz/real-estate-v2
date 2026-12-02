import { describe, expect, it } from 'vitest'
import { buildSeed } from '@/data/seed'
import type { Lead } from '@/domain/types'
import { bookedWindow, furthestStage, LOST_STEPS, lostWindow, weakestStep } from './pipeline-summary'

const now = new Date(2026, 10, 27, 10, 0)
const db = buildSeed(now)
const value = (l: Lead) => l.deal?.value ?? l.requirement.budgetMax ?? 0

describe('Pipeline summary', () => {
  it('booked in the last 30 days: only booked or won leads, the running total ends at the value', () => {
    const b = bookedWindow(db.leads, now, value)
    expect(b.count).toBeGreaterThan(0)
    expect(b.steps).toHaveLength(b.count)
    expect(b.steps.at(-1)!.y).toBe(b.value)
    expect(b.steps.every((p) => p.x >= 0 && p.x <= 1)).toBe(true)
    expect(b.avg).toBe(Math.round(b.value / b.count))
  })
  it('periods: 90 days and all time include at least what 30 days does; all time has no "vs before"', () => {
    const d30 = bookedWindow(db.leads, now, value, 30), d90 = bookedWindow(db.leads, now, value, 90), all = bookedWindow(db.leads, now, value, 'all')
    expect(d90.count).toBeGreaterThanOrEqual(d30.count)
    expect(all.count).toBeGreaterThanOrEqual(d90.count)
    expect(all.change).toBeNull()
    expect(all.steps.every((p) => p.x >= 0 && p.x <= 1)).toBe(true)
  })
  it('every executive has a booking in the last 30 days; an empty period still names the last booking', () => {
    for (const id of ['u-arjun', 'u-sneha', 'u-vikram']) expect(bookedWindow(db.leads.filter((l) => l.ownerId === id), now, value, 30).count, id).toBeGreaterThan(0)
    const old = bookedWindow(db.leads, new Date(now.getTime() + 400 * 86_400_000), value, 30)
    expect(old.count).toBe(0)
    expect(old.last?.name).toBeTruthy()
  })
  it('lost in the last 90 days: every lost lead counted once in "where"', () => {
    const l = lostWindow(db.leads, now, value)
    expect(l.count).toBeGreaterThan(0)
    expect(LOST_STEPS.reduce((n, s) => n + l.where[s], 0)).toBe(l.count)
  })
  it('the furthest stage ignores Lost and takes the highest stage in the history', () => {
    const lead = db.leads.find((x) => x.stage === 'lost')!
    expect(furthestStage(lead)).not.toBe('lost')
  })
  it('the weakest step is the open stage with the highest drop-off', () => {
    const rows = [
      { stage: 'new' as const, reached: 10, conversionPct: 90, dropOffPct: 10, avgDays: 1 },
      { stage: 'contacted' as const, reached: 9, conversionPct: 60, dropOffPct: 40, avgDays: 2 },
      { stage: 'qualified' as const, reached: 5, conversionPct: 80, dropOffPct: 20, avgDays: 3 },
    ]
    expect(weakestStep(rows)).toEqual({ from: 'contacted', to: 'qualified', pct: 40 })
    expect(weakestStep([])).toBeNull()
  })
})
