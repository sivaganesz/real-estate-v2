/**
 * Live Perfox AI provider (master prompt §12.1): POSTs `{ task, input, context, perfox }` to VITE_AI_ENDPOINT
 * (a backend/Perfox proxy that holds credentials — never a secret key in frontend code). Sends an RBAC-scoped CRM
 * snapshot so Perfox can answer questions, extract structured records, and optionally emit `uiActions` (`drive_ui`)
 * over the client-side store. Falls back cleanly per call to the simulated provider when offline or unconfigured.
 */
import { visible } from '@/services/queries/visibility'
import { dispatchDriveUI, type DriveUIAction } from './drive-ui'
import type { AIContext, AIService, AITask } from '../types'

const TIMEOUT_MS = 15_000

export interface LiveProviderOptions {
  model?: string
  agentId?: string
  kbId?: string
  token?: string
}

/** RBAC-scoped snapshot for Perfox / backend proxy: never sends records the active role cannot see. */
function buildLiveContext(ctx: AIContext) {
  const db = ctx.db()
  const leads = visible.leads(db, ctx.actor)
  const properties = db.properties
  const appointments = visible.appointments(db, ctx.actor)
  const tasks = visible.tasks(db, ctx.actor)

  let record: Record<string, unknown> | undefined
  if (ctx.selection) {
    const { kind, id } = ctx.selection
    if (kind === 'lead') {
      const lead = leads.find((l) => l.id === id)
      if (lead) {
        record = {
          kind,
          lead,
          recentActivities: db.activities.filter((a) => a.refs.some((r) => r.kind === 'lead' && r.id === id)).slice(0, 8),
          openTasks: tasks.filter((t) => t.leadId === id && t.status === 'open').slice(0, 6),
          upcomingAppointments: appointments.filter((a) => a.leadId === id).slice(0, 5),
        }
      }
    } else if (kind === 'client') {
      const client = visible.clients(db, ctx.actor).find((c) => c.id === id)
      if (client) record = { kind, client }
    } else if (kind === 'property') {
      const property = properties.find((p) => p.id === id)
      if (property) record = { kind, property }
    } else if (kind === 'appointment') {
      const appointment = appointments.find((a) => a.id === id)
      if (appointment) record = { kind, appointment }
    }
  }

  return {
    actor: { id: ctx.actor.id, name: ctx.actor.name, role: ctx.role },
    route: ctx.route,
    selection: ctx.selection,
    now: ctx.now.toISOString(),
    record,
    summary: {
      leads: leads.slice(0, 40).map((l) => ({
        id: l.id, name: l.name, stage: l.stage, ownerId: l.ownerId, phone: l.phone,
        budgetMax: l.requirement.budgetMax, localities: l.requirement.localities, configurations: l.requirement.configurations,
      })),
      properties: properties.slice(0, 30).map((p) => ({
        id: p.id, title: p.title, type: p.type, status: p.status, price: p.price, locality: p.location.locality, city: p.location.city,
      })),
      team: db.users.filter((u) => u.status === 'active').map((u) => ({ id: u.id, name: u.name, role: u.role, availability: u.availability })),
    },
  }
}

export function createLiveProvider(endpoint: string, fallback: AIService, opts: LiveProviderOptions | string = {}): AIService {
  const options: LiveProviderOptions = typeof opts === 'string' ? { model: opts } : opts
  async function call<T>(task: AITask, input: unknown, ctx: AIContext, simulate: () => Promise<T>): Promise<T> {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
    try {
      const headers: Record<string, string> = { 'content-type': 'application/json' }
      if (options.token) headers.authorization = `Bearer ${options.token}`
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          task,
          input,
          context: buildLiveContext(ctx),
          model: options.model,
          perfox: (options.agentId || options.kbId) ? { agentId: options.agentId, kbId: options.kbId } : undefined,
        }),
        signal: ctrl.signal,
      })
      if (!res.ok) throw new Error(`AI proxy ${res.status}`)
      const data = (await res.json()) as T & { uiActions?: DriveUIAction[] }
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        if ('uiActions' in data) dispatchDriveUI(data.uiActions)
        return { ...data, mode: 'live' } as T
      }
      return data
    } catch {
      return simulate()
    } finally {
      clearTimeout(timer)
    }
  }
  return {
    mode: 'live',
    extractLead: (text, ctx) => call('extractLead', { text }, ctx, () => fallback.extractLead(text, ctx)),
    extractProperty: (text, ctx) => call('extractProperty', { text }, ctx, () => fallback.extractProperty(text, ctx)),
    extractAppointment: (text, ctx) => call('extractAppointment', { text }, ctx, () => fallback.extractAppointment(text, ctx)),
    qualifyLead: (leadId, ctx) => call('qualifyLead', { leadId }, ctx, () => fallback.qualifyLead(leadId, ctx)),
    scoreLead: (leadId, ctx) => call('scoreLead', { leadId }, ctx, () => fallback.scoreLead(leadId, ctx)),
    // matching stays rule-based (it needs the full inventory); the proxy is not asked
    matchProperties: (leadId, ctx) => fallback.matchProperties(leadId, ctx),
    summarize: (target, ctx) => call('summarize', target, ctx, () => fallback.summarize(target, ctx)),
    generateMessage: (req, ctx) => call('generateMessage', req, ctx, () => fallback.generateMessage(req, ctx)),
    suggestNextAction: (leadId, ctx) => call('suggestNextAction', { leadId }, ctx, () => fallback.suggestNextAction(leadId, ctx)),
    insights: (scope, ctx) => call('insights', { scope }, ctx, () => fallback.insights(scope, ctx)),
    mapColumns: (headers, sample, kind, ctx) => call('mapColumns', { headers, sample, kind }, ctx, () => fallback.mapColumns(headers, sample, kind, ctx)),
    parseCommand: (text, ctx) => call('parseCommand', { text }, ctx, () => fallback.parseCommand(text, ctx)),
    readUpdate: (target, text, ctx) => call('readUpdate', { target, text }, ctx, () => fallback.readUpdate(target, text, ctx)),
  }
}
