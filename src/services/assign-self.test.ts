/**
 * A manager can take leads themselves: a new (unassigned) lead, or one an executive of their team holds (take over).
 * The automatic pick still chooses executives only, and an executive cannot assign at all.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { buildSeed } from '@/data/seed'
import type { ID, User } from '@/domain/types'
import { can } from '@/lib/permissions'
import { useDbStore } from '@/store/db-store'
import { assignLead, assignLeads, unassignedLeadIds } from './assignments'
import { clock, runAs } from './core/actor'
import { getDb } from './core/commit'
import { visible } from './queries/visibility'

const NOW = new Date(2026, 10, 27, 10, 0)
const user = (id: ID): User => getDb().users.find((u) => u.id === id)!
const as = <T>(id: ID, fn: () => T): T => runAs(user(id), fn)
const lead = (id: ID) => getDb().leads.find((l) => l.id === id)!
const MANAGER = 'u-rohit'

beforeEach(() => {
  clock.now = () => NOW
  useDbStore.setState({ db: buildSeed(NOW) })
})

describe('a manager assigns leads to themselves', () => {
  it('takes a new lead from the unassigned queue, and then sees and can work it', () => {
    const id = unassignedLeadIds(getDb(), user(MANAGER))[0]
    as(MANAGER, () => assignLead(id, MANAGER))
    expect(lead(id).ownerId).toBe(MANAGER)
    expect(getDb().assignments.at(-1)).toMatchObject({ leadId: id, toUserId: MANAGER })
    expect(visible.leads(getDb(), user(MANAGER)).some((l) => l.id === id)).toBe(true)
    expect(can(user(MANAGER), 'lead.edit', lead(id), getDb())).toBe(true)
  })

  it("takes over a lead from an executive of the team", () => {
    const held = getDb().leads.find((l) => l.ownerId === 'u-arjun' && l.stage !== 'converted' && l.stage !== 'lost')!
    as(MANAGER, () => assignLead(held.id, MANAGER))
    expect(lead(held.id).ownerId).toBe(MANAGER)
  })

  it('the automatic pick never chooses the manager', () => {
    const ids = unassignedLeadIds(getDb(), user(MANAGER))
    const { result } = as(MANAGER, () => assignLeads(ids, 'auto'))
    expect(result.every((r) => r.to !== MANAGER)).toBe(true)
  })

  it('an executive cannot assign, not even to themselves', () => {
    const id = unassignedLeadIds(getDb(), user(MANAGER))[0]
    expect(() => as('u-arjun', () => assignLead(id, 'u-arjun'))).toThrow()
  })
})
