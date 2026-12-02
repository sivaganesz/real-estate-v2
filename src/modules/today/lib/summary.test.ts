import { describe, expect, it } from 'vitest'
import { buildSeed } from '@/data/seed'
import { OPEN_STAGES } from '@/domain/catalogue'
import { listedClients } from '@/lib/client-journey'
import { visible } from '@/services/queries/visibility'
import { executiveToday } from '@/services/queries/today'
import { clientMotion, doneToday, pipelineByStage, spotlightLeads } from './exec-summary'
import { cityPace, latestBookings, teamFollowUpsToday, topSources } from './manager-summary'

const now = new Date(2026, 10, 27, 10, 0)
const db = buildSeed(now)
const arjun = db.leads.filter((l) => l.ownerId === 'u-arjun')

describe('Today summaries (executive)', () => {
  it('lists every open stage once, with counts that add up to the open leads', () => {
    const open = arjun.filter((l) => OPEN_STAGES.includes(l.stage))
    const rows = pipelineByStage(open)
    expect(rows.map((r) => r.stage)).toEqual(OPEN_STAGES)
    expect(rows.reduce((n, r) => n + r.count, 0)).toBe(open.length)
  })
  it('counts work done today: completed tasks and recorded outcomes of the user only', () => {
    const before = doneToday(db, 'u-arjun', now)
    const task = db.tasks.find((t) => t.ownerId === 'u-arjun' && t.status === 'open')!
    const after = doneToday({ ...db, tasks: db.tasks.map((t) => (t.id === task.id ? { ...t, status: 'done' as const, completedAt: now.toISOString() } : t)) }, 'u-arjun', now)
    expect(after).toBe(before + 1)
    expect(doneToday(db, 'u-nobody', now)).toBe(0)
  })
  it('client motion: in-progress clients first (least recently updated first), then converted and cancelled', () => {
    const rows = clientMotion(db.clients, now)
    expect(rows).toHaveLength(db.clients.length)
    const done = rows.map((r) => r.client.status === 'converted' || r.client.status === 'cancelled')
    expect(done.indexOf(true) === -1 || done.slice(done.indexOf(true)).every(Boolean)).toBe(true)
    const active = rows.filter((_, i) => !done[i])
    for (let i = 1; i < active.length; i++) expect(active[i - 1].idleDays >= active[i].idleDays).toBe(true)
    expect(rows.filter((_, i) => done[i]).every((r) => !r.next)).toBe(true)
  })
  it('Arjun\'s Today clients are the ones the Clients page lists for him', () => {
    const user = db.users.find((u) => u.id === 'u-arjun')!
    const mine = listedClients(visible.clients(db, user).filter((c) => c.ownerId === user.id), db.properties)
    expect(mine.every((c) => c.ownerId === 'u-arjun' && db.properties.some((p) => p.id === c.propertyId))).toBe(true)
    expect(mine.map((c) => c.name).sort()).toEqual(['Anil Kapoor', 'Kiran Gowda', 'Naveen Kumar', 'Prakash Shetty'])
  })
})

describe('Spotlight', () => {
  it('top three of the given leads, best property match first', () => {
    const open = arjun.filter((l) => OPEN_STAGES.includes(l.stage))
    const rows = spotlightLeads(open, db, now)
    expect(rows.length).toBeLessThanOrEqual(3)
    expect(rows.every((r) => r.lead.ownerId === 'u-arjun')).toBe(true)
    for (let i = 1; i < rows.length; i++) expect((rows[i - 1].best?.score ?? 0) >= (rows[i].best?.score ?? 0)).toBe(true)
    expect(rows.every((r) => (r.matches > 0) === !!r.best)).toBe(true)
  })
})

describe('Today (executive) shows only the executive\'s own records', () => {
  for (const id of ['u-arjun', 'u-sneha', 'u-vikram']) {
    it(`${id}: every lead, task, appointment and client on Today is assigned to ${id}`, () => {
      const user = db.users.find((u) => u.id === id)!
      const d = executiveToday(db, user, now)
      const owner = (leadId?: string) => (leadId ? db.leads.find((l) => l.id === leadId)?.ownerId : id)
      const leadIds = [
        ...d.items.map((i) => i.leadId), ...d.hot.map((l) => l.id), ...d.newToday.map((l) => l.id), ...d.notContacted.map((l) => l.id),
        ...d.visitedNotBooked.map((v) => v.lead.id), ...d.matches.map((m) => m.lead.id), ...d.appointments.map((a) => a.leadId),
        ...d.overdue.map((t) => t.leadId), ...d.dueToday.map((t) => t.leadId),
      ]
      expect(leadIds.filter((l) => owner(l) !== id)).toEqual([])
      expect([...d.overdue, ...d.dueToday, ...d.appointments].every((x) => x.ownerId === id)).toBe(true)
      expect(visible.leads(db, user).every((l) => l.ownerId === id)).toBe(true)
      expect(visible.clients(db, user).every((c) => c.ownerId === id)).toBe(true)
    })
  }
})

describe('Today summaries (manager and admin)', () => {
  it('team follow-ups: done never exceeds the total', () => {
    const f = teamFollowUpsToday(db.tasks, ['u-arjun', 'u-sneha', 'u-vikram'], now)
    expect(f.done).toBeLessThanOrEqual(f.total)
  })
  it('latest bookings are booked or won, newest first', () => {
    const l = latestBookings(db.leads, 5)
    expect(l.every((x) => x.stage === 'booked' || x.stage === 'converted')).toBe(true)
    for (let i = 1; i < l.length; i++) expect(l[i - 1].deal!.bookedAt! >= l[i].deal!.bookedAt!).toBe(true)
  })
  it('city pace covers every live listing once', () => {
    const rows = cityPace(db.properties, db.leads, now)
    expect(rows.reduce((n, r) => n + r.units, 0)).toBe(db.properties.filter((p) => p.listing === 'live').length)
    expect(rows.every((r) => r.sold + r.available <= r.units)).toBe(true)
  })
  it('top sources are sorted by lead count', () => {
    const s = topSources(db.leads)
    for (let i = 1; i < s.length; i++) expect(s[i - 1].count >= s[i].count).toBe(true)
  })
})
