/**
 * The numbers behind the Manager Today cards that the Today query does not already give: the team's follow-ups due
 * today (done / total, for the side panel), the latest bookings, and the inventory selling pace by city. Pure.
 */
import type { ID, Lead, LeadSource, Property, Task } from '@/domain/types'
import { localDay } from '@/lib/dates'

const DAY = 86_400_000

/** Follow-ups of the team due today (open or done) plus the ones already overdue: how many are done. */
export function teamFollowUpsToday(tasks: Task[], teamIds: ID[], now: Date) {
  const today = localDay(now)
  const nowIso = now.toISOString()
  const ids = new Set(teamIds)
  const mine = tasks.filter((t) => ids.has(t.ownerId) && t.status !== 'cancelled')
  const dueToday = mine.filter((t) => localDay(t.dueAt) === today)
  const overdue = mine.filter((t) => t.status === 'open' && t.dueAt < nowIso && localDay(t.dueAt) < today)
  return { done: dueToday.filter((t) => t.status === 'done').length, total: dueToday.length + overdue.length }
}

/** Leads booked (or won) most recently, newest first. */
export const latestBookings = (leads: Lead[], n = 2): Lead[] =>
  leads.filter((l) => l.deal?.bookedAt && (l.stage === 'booked' || l.stage === 'converted'))
    .sort((a, b) => b.deal!.bookedAt!.localeCompare(a.deal!.bookedAt!))
    .slice(0, n)

/** Live inventory per city: units, sold or booked, available, and bookings in the last 90 days (per month). */
export function cityPace(properties: Property[], leads: Lead[], now: Date) {
  const since = new Date(now.getTime() - 90 * DAY).toISOString()
  const live = properties.filter((p) => p.listing === 'live')
  const cities = [...new Set(live.map((p) => p.location.city))]
  return cities.map((city) => {
    const units = live.filter((p) => p.location.city === city)
    const ids = new Set(units.map((p) => p.id))
    const recent = leads.filter((l) => l.deal?.propertyId && ids.has(l.deal.propertyId) && (l.deal.bookedAt ?? '') >= since).length
    return {
      city,
      units: units.length,
      sold: units.filter((p) => p.status === 'sold' || p.status === 'booked').length,
      available: units.filter((p) => p.status === 'available').length,
      perMonth: Math.round((recent / 3) * 10) / 10,
    }
  }).sort((a, b) => b.units - a.units || a.city.localeCompare(b.city))
}

/** Lead sources by how many leads they brought, top first. */
export function topSources(leads: Pick<Lead, 'source'>[], n = 3): { source: LeadSource; count: number }[] {
  const m = new Map<LeadSource, number>()
  for (const l of leads) m.set(l.source, (m.get(l.source) ?? 0) + 1)
  return [...m.entries()].map(([source, count]) => ({ source, count })).sort((a, b) => b.count - a.count).slice(0, n)
}
