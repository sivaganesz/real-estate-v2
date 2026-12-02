/**
 * The numbers behind the Sales Executive Today cards that the Today query does not already give: work done today (the
 * "Your day" progress), open leads by stage (My pipeline) and where each assigned client is after booking (Assigned
 * client motion). Pure functions over the data the user can see.
 */
import { OPEN_STAGES } from '@/domain/catalogue'
import type { Appointment, Client, DB, ID, Lead, PipelineStageKey, Task } from '@/domain/types'
import { clientTodos, nextStatus } from '@/lib/client-journey'
import { localDay } from '@/lib/dates'
import { isMatchableLead, propertiesForLead, type Match } from '@/lib/matching'

const DAY = 86_400_000

/** One thing done today: a completed task, or an appointment whose outcome was recorded. */
export type DoneItem = { kind: 'task'; task: Task; at: string } | { kind: 'appointment'; appointment: Appointment; at: string }

/** Tasks the user completed today and appointments of theirs whose outcome was recorded today, latest first. */
export function doneTodayItems(db: { tasks: Task[]; appointments: Appointment[] }, userId: ID, now: Date): DoneItem[] {
  const today = localDay(now)
  const tasks: DoneItem[] = db.tasks
    .filter((t) => t.ownerId === userId && t.status === 'done' && t.completedAt && localDay(t.completedAt) === today)
    .map((task) => ({ kind: 'task', task, at: task.completedAt! }))
  const visits: DoneItem[] = db.appointments
    .filter((a) => a.ownerId === userId && (a.status === 'completed' || a.status === 'noShow') && localDay(a.updatedAt) === today)
    .map((appointment) => ({ kind: 'appointment', appointment, at: appointment.updatedAt }))
  return [...tasks, ...visits].sort((a, b) => b.at.localeCompare(a.at))
}

/** How many things the user finished today (the "Your day" progress). */
export const doneToday = (db: { tasks: Task[]; appointments: Appointment[] }, userId: ID, now: Date): number => doneTodayItems(db, userId, now).length

/** Open leads per open stage, in pipeline order (stages with none included, so the card keeps its shape). */
export function pipelineByStage(leads: Pick<Lead, 'stage'>[]): { stage: PipelineStageKey; count: number }[] {
  return OPEN_STAGES.map((stage) => ({ stage, count: leads.filter((l) => l.stage === stage).length }))
}

/** Clients in progress first (the one left longest without an update first), then converted and cancelled ones; each
 * with days since its last update, the first thing still to do and the next journey step. */
const DONE: Client['status'][] = ['converted', 'cancelled']
export function clientMotion(clients: Client[], now: Date) {
  return clients
    .map((c) => ({ client: c, idleDays: Math.max(0, Math.floor((now.getTime() - new Date(c.updatedAt).getTime()) / DAY)), todo: clientTodos(c)[0], next: nextStatus(c.status) }))
    .sort((a, b) => Number(DONE.includes(a.client.status)) - Number(DONE.includes(b.client.status)) || b.idleDays - a.idleDays || a.client.name.localeCompare(b.client.name))
}

/** Spotlight: the leads with the best-matching properties first (best match %, then how many match), at most n. Pass
 * only the executive's own open leads. */
export function spotlightLeads(leads: Lead[], db: Pick<DB, 'properties' | 'settings'>, now: Date, n = 3): { lead: Lead; matches: number; best?: Match }[] {
  return leads
    .filter(isMatchableLead)
    .map((lead) => {
      const matches = propertiesForLead(lead, db.properties, db.settings, now)
      return { lead, matches: matches.length, best: matches[0] }
    })
    .sort((a, b) => (b.best?.score ?? 0) - (a.best?.score ?? 0) || b.matches - a.matches || a.lead.name.localeCompare(b.lead.name))
    .slice(0, n)
}
