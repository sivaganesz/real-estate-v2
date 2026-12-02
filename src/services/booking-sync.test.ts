/**
 * BOOKING_SYNC (core/effects.ts): one booking is one lead, one client and one property, kept in step whichever page
 * changes it — the pipeline / lead page (lead stage) or the Clients page (client journey).
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { buildSeed } from '@/data/seed'
import type { Client, DB, ID, PipelineStageKey, PropertyStatus, User } from '@/domain/types'
import { useDbStore } from '@/store/db-store'
import { changeClientStatus } from './clients'
import { clock, runAs } from './core/actor'
import { getDb } from './core/commit'
import { undo } from './core/undo'
import { changeStage } from './leads'

const NOW = new Date(2026, 10, 27, 10, 0)
const user = (id: ID): User => getDb().users.find((u) => u.id === id)!
const as = <T>(id: ID, fn: () => T): T => runAs(user(id), fn)
const lead = (id: ID) => getDb().leads.find((l) => l.id === id)!
const client = (id: ID) => getDb().clients.find((c) => c.id === id)!
const prop = (id: ID) => getDb().properties.find((p) => p.id === id)!

const STAGE: Record<Client['status'], PipelineStageKey> = { booked: 'booked', agreement: 'converted', loanProcessing: 'converted', registered: 'converted', converted: 'converted', cancelled: 'lost' }
const PROP: Record<Client['status'], PropertyStatus> = { booked: 'booked', agreement: 'booked', loanProcessing: 'booked', registered: 'sold', converted: 'sold', cancelled: 'available' }

/** Every client agrees with its lead and its property. */
function expectInStep(db: DB) {
  for (const c of db.clients) {
    const l = db.leads.find((x) => x.id === c.leadId)
    if (!l) continue
    expect(l.clientId, c.id).toBe(c.id)
    expect(l.stage, `${c.id} ${c.status}`).toBe(STAGE[c.status])
    if (c.propertyId) {
      expect(l.deal?.propertyId, c.id).toBe(c.propertyId)
      expect(db.properties.find((p) => p.id === c.propertyId)?.status, `${c.id} ${c.status}`).toBe(PROP[c.status])
    }
  }
}

beforeEach(() => {
  clock.now = () => NOW
  useDbStore.setState({ db: buildSeed(NOW) })
})

describe('booking sync: lead, client and property stay one record', () => {
  it('the demo data is already in step', () => {
    expectInStep(getDb())
  })

  it('the client journey moves the lead stage and the property (Clients page → Leads and Properties)', () => {
    // CL-1016: Swati Chawla, booked, with PRP-1008 booked
    const c = client('CL-1016')
    as('u-admin', () => changeClientStatus(c.id, 'agreement'))
    expect(lead(c.leadId).stage).toBe('converted')
    expect(prop(c.propertyId!).status).toBe('booked')
    as('u-admin', () => changeClientStatus(c.id, 'registered'))
    expect(prop(c.propertyId!).status).toBe('sold')
    as('u-admin', () => changeClientStatus(c.id, 'booked'))
    expect(lead(c.leadId).stage).toBe('booked')
    expect(prop(c.propertyId!).status).toBe('booked')
    expectInStep(getDb())
    // one client, and no second documents task for stepping back to Booked
    expect(getDb().clients.filter((x) => x.leadId === c.leadId)).toHaveLength(1)
    expect(getDb().tasks.filter((t) => t.leadId === c.leadId && t.autoReason === 'bookingDocs' && t.status === 'open').length).toBeLessThanOrEqual(1)
  })

  it('cancelling on the Clients page loses the lead and frees the property; undo puts all three back', () => {
    const c = client('CL-1016')
    const before = { stage: lead(c.leadId).stage, prop: prop(c.propertyId!).status }
    const r = as('u-admin', () => changeClientStatus(c.id, 'cancelled'))
    expect(lead(c.leadId)).toMatchObject({ stage: 'lost', lost: { reason: 'other', note: 'Booking cancelled' } })
    expect(prop(c.propertyId!).status).toBe('available')
    expectInStep(getDb())
    expect(undo(r.undoToken)).toBe(true)
    expect(client(c.id).status).toBe('booked')
    expect(lead(c.leadId).stage).toBe(before.stage)
    expect(prop(c.propertyId!).status).toBe(before.prop)
  })

  it('booking on the lead creates the one client and books the property; losing it cancels both (Leads → Clients and Properties)', () => {
    const l = getDb().leads.find((x) => x.ownerId === 'u-arjun' && x.stage === 'negotiation')!
    const p = getDb().properties.find((x) => x.status === 'available' && x.listing === 'live')!
    as('u-arjun', () => changeStage(l.id, 'booked', { deal: { propertyId: p.id, bookingAmount: 500_000, value: p.price } }))
    const c = getDb().clients.find((x) => x.leadId === l.id)!
    expect(c).toMatchObject({ status: 'booked', propertyId: p.id })
    expect(lead(l.id).clientId).toBe(c.id)
    expect(prop(p.id).status).toBe('booked')

    as('u-arjun', () => changeStage(l.id, 'lost', { lost: { reason: 'loanRejected' } }))
    expect(client(c.id).status).toBe('cancelled')
    expect(prop(p.id).status).toBe('available')

    // booked again: the same client comes back, not a second one
    as('u-arjun', () => changeStage(l.id, 'booked', { deal: { propertyId: p.id, bookingAmount: 500_000 } }))
    expect(getDb().clients.filter((x) => x.leadId === l.id)).toHaveLength(1)
    expect(client(c.id).status).toBe('booked')
    expect(prop(p.id).status).toBe('booked')
    expectInStep(getDb())
  })

  it('marking the lead won moves a booked client on and sells the property', () => {
    const c = client('CL-1016')
    as('u-admin', () => changeStage(c.leadId, 'converted'))
    expect(client(c.id).status).toBe('converted')
    expect(prop(c.propertyId!).status).toBe('sold')
    expectInStep(getDb())
  })

  it('a property another live booking holds is not freed', () => {
    const c = client('CL-1016')
    const other = getDb().leads.find((x) => x.stage === 'negotiation')!
    useDbStore.setState((s) => ({ db: { ...s.db, leads: s.db.leads.map((x) => (x.id === other.id ? { ...x, stage: 'booked' as const, deal: { propertyId: c.propertyId } } : x)) } }))
    as('u-admin', () => changeClientStatus(c.id, 'cancelled'))
    expect(prop(c.propertyId!).status).toBe('booked')
  })
})
