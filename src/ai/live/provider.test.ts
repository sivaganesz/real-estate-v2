import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildSeed } from '@/data/seed'
import type { Lead, User } from '@/domain/types'
import { createSimulatedProvider } from '../simulated/provider'
import type { AIContext } from '../types'
import { subscribeDriveUI, type DriveUIAction } from './drive-ui'
import { createLiveProvider } from './provider'

function makeContext(role: 'executive' | 'manager' | 'admin' = 'executive'): AIContext {
  const db = buildSeed(new Date('2026-12-08T09:00:00Z'))
  const actor = db.users.find((u: User) => u.role === role)!
  const ownLead = db.leads.find((l: Lead) => l.ownerId === actor.id) ?? db.leads[0]
  return {
    role,
    actor,
    route: `/leads/${ownLead.id}`,
    selection: { kind: 'lead', id: ownLead.id },
    now: new Date('2026-12-08T09:00:00Z'),
    db: () => db,
  }
}

describe('createLiveProvider (Perfox AI bridge)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('sends RBAC-scoped context, perfox metadata, Bearer token, and dispatches uiActions', async () => {
    const ctx = makeContext('executive')
    const receivedActions: DriveUIAction[] = []
    const unsub = subscribeDriveUI((action) => receivedActions.push(action))

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        intent: 'brief',
        reply: { mode: 'live', text: 'Summary from Perfox agent', bullets: ['Call today'] },
        proposals: [],
        uiActions: [{ kind: 'toast', message: 'Synced with Perfox', tone: 'success' }],
      }),
    })
    vi.stubGlobal('fetch', fetchMock)

    const live = createLiveProvider('https://perfox.example/agent', createSimulatedProvider(), {
      model: 'perfox-real-estate-v1',
      agentId: 'AGT-101',
      kbId: 'KB-202',
      token: 'dev-token',
    })

    const res = await live.parseCommand('brief me', ctx)
    unsub()

    expect(res.mode).toBe('live')
    expect(res.reply.text).toBe('Summary from Perfox agent')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer dev-token')
    const body = JSON.parse(String(init.body)) as {
      task: string
      model: string
      perfox: { agentId: string; kbId: string }
      context: {
        actor: { id: string; role: string }
        record?: { kind: string; lead?: { id: string } }
        summary: { leads: Array<{ ownerId?: string }> }
      }
    }
    expect(body.task).toBe('parseCommand')
    expect(body.model).toBe('perfox-real-estate-v1')
    expect(body.perfox).toEqual({ agentId: 'AGT-101', kbId: 'KB-202' })
    expect(body.context.record?.kind).toBe('lead')
    expect(body.context.summary.leads.every((l) => l.ownerId === ctx.actor.id)).toBe(true)
    expect(receivedActions).toEqual([{ kind: 'toast', message: 'Synced with Perfox', tone: 'success' }])
  })

  it('falls back cleanly to simulated provider when endpoint fails or returns non-OK', async () => {
    const ctx = makeContext('manager')
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 503 })
    vi.stubGlobal('fetch', fetchMock)

    const live = createLiveProvider('https://perfox.example/agent', createSimulatedProvider())
    const res = await live.parseCommand('brief me', ctx)

    expect(res.mode).toBe('simulated')
    expect(res.intent).toBeTruthy()
    expect((res.reply.text + (res.reply.bullets ?? []).join(' ')).length).toBeGreaterThan(0)
  })
})
