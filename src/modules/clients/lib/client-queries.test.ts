import { describe, expect, it } from 'vitest'
import { buildSeed } from '@/data/seed'
import { bookingsByMonth, clientKpis, clientTodos, docsProgress, listedClients, matchesClient, missingStandardDocs, nextStatus, sortClients } from './client-queries'

const now = new Date(2026, 10, 27, 10, 0)
const db = buildSeed(now)
const swati = db.clients.find((c) => c.name === 'Swati Chawla')!

describe('client journey', () => {
  it('moves forward one step at a time and stops at the end', () => {
    expect(nextStatus('booked')).toBe('agreement')
    expect(nextStatus('registered')).toBe('converted')
    expect(nextStatus('converted')).toBeUndefined()
    expect(nextStatus('cancelled')).toBeUndefined()
  })

  it('tracks documents and what is left to do', () => {
    const p = docsProgress(swati)
    expect(p.total).toBe(4)
    expect(p.verified).toBe(1)
    expect(p.pending).toBe(1)
    expect(clientTodos(swati)).toEqual(['kyc', 'documents', 'loan', 'agreement'])
    expect(missingStandardDocs(swati)).toContain('Sale agreement')
    expect(missingStandardDocs(swati)).not.toContain('PAN card')
  })

  it('filters, sorts and sums', () => {
    expect(db.clients.filter((c) => matchesClient(c, { q: 'swati' }, {}))).toHaveLength(1)
    expect(db.clients.filter((c) => matchesClient(c, { statuses: ['booked'] }, {})).map((c) => c.name)).toEqual(['Swati Chawla'])
    const byValue = sortClients(db.clients, 'value')
    expect(byValue[0].dealValue ?? 0).toBeGreaterThanOrEqual(byValue.at(-1)!.dealValue ?? 0)
    const k = clientKpis(db.clients)
    expect(k.total).toBe(db.clients.length)
    expect(k.byStatus.booked).toBe(1)
    expect(k.value).toBeGreaterThan(0)
    const months = bookingsByMonth(db.clients, now)
    expect(months).toHaveLength(6)
    expect(months.reduce((a, b) => a + b, 0)).toBeGreaterThan(0)
  })
})

describe('clients listed on the Clients page', () => {
  it('lists only clients whose property is in the inventory, and leaves every record in place', () => {
    const listed = listedClients(db.clients, db.properties)
    expect(listed.length).toBeGreaterThan(0)
    expect(listed.every((c) => db.properties.some((p) => p.id === c.propertyId))).toBe(true)
    // the ones left out have no property anywhere in the data; their records and leads stay
    const left = db.clients.filter((c) => !listed.includes(c))
    expect(left.every((c) => !c.propertyId && !db.leads.find((l) => l.id === c.leadId)?.deal?.propertyId)).toBe(true)
    expect(left.every((c) => db.leads.some((l) => l.clientId === c.id))).toBe(true)
    expect(listed).toContain(swati)
  })
  it('drops a client whose property was deleted', () => {
    expect(listedClients([{ propertyId: 'PRP-GONE' }, { propertyId: undefined }], db.properties)).toEqual([])
  })
})
