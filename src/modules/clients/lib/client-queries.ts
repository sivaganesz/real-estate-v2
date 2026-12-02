/**
 * Clients after booking (master prompt §7 "Clients"): the post-booking journey Booked → Agreement → Loan processing →
 * Registered → Converted (or Cancelled), the documents checklist and simple list filters. Pure: no React, no store.
 */
import type { Client, ID, Lead, Property } from '@/domain/types'
import { CLIENT_FLOW, type ClientStatus } from '@/lib/client-journey'

export { CLIENT_FLOW, clientTodos, docsProgress, flowStep, listedClients, nextStatus, type ClientStatus, type ClientTodo } from '@/lib/client-journey'
export const CLIENT_STATUSES: ClientStatus[] = [...CLIENT_FLOW, 'cancelled']
export const LOAN_STATUSES: NonNullable<Client['loan']>['status'][] = ['notApplied', 'applied', 'sanctioned', 'disbursed']
export const DOC_STATUSES: Client['documents'][number]['status'][] = ['pending', 'received', 'verified']

/** The usual paperwork after a booking in India. Stored by name (data); the UI translates names it knows. */
export const STANDARD_DOCS = ['PAN card', 'Aadhaar', 'Booking form', 'Token receipt', 'Sale agreement', 'Loan sanction letter', 'Bank statements (6 months)']
/** i18n keys for the standard names (`clients:doc.<key>`); other names are shown as typed. */
export const DOC_KEY: Record<string, string> = {
  'PAN card': 'pan', Aadhaar: 'aadhaar', 'Booking form': 'bookingForm', 'Token receipt': 'tokenReceipt', 'Sale agreement': 'saleAgreement',
  'Loan sanction letter': 'loanSanction', 'Bank statements (6 months)': 'bankStatements',
}

/** Documents in the standard list the client does not have yet. */
export const missingStandardDocs = (c: Pick<Client, 'documents'>) => STANDARD_DOCS.filter((n) => !c.documents.some((d) => d.name.toLowerCase() === n.toLowerCase()))

export type ClientFilters = { q?: string; statuses?: ClientStatus[]; owners?: ID[]; loan?: NonNullable<Client['loan']>['status'][] }

export function matchesClient(c: Client, f: ClientFilters, look: { property?: Property; ownerName?: string }): boolean {
  if (f.q) {
    const hay = [c.id, c.leadId, c.name, c.phone, c.email, c.city, look.property?.title, look.property?.projectName, look.ownerName].join(' ').toLowerCase()
    if (!f.q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w))) return false
  }
  if (f.statuses?.length && !f.statuses.includes(c.status)) return false
  if (f.owners?.length && !f.owners.includes(c.ownerId)) return false
  if (f.loan?.length && !f.loan.includes(c.loan?.status ?? 'notApplied')) return false
  return true
}

export type ClientSort = 'recent' | 'value' | 'name'
export function sortClients(list: Client[], by: ClientSort): Client[] {
  const out = [...list]
  if (by === 'value') return out.sort((a, b) => (b.dealValue ?? 0) - (a.dealValue ?? 0))
  if (by === 'name') return out.sort((a, b) => a.name.localeCompare(b.name))
  return out.sort((a, b) => b.bookedAt.localeCompare(a.bookedAt))
}

/** Headline numbers for the list (active = not converted / cancelled). */
export function clientKpis(clients: Client[]) {
  const active = clients.filter((c) => c.status !== 'converted' && c.status !== 'cancelled')
  return {
    total: clients.length,
    active: active.length,
    value: clients.filter((c) => c.status !== 'cancelled').reduce((n, c) => n + (c.dealValue ?? 0), 0),
    loanInProgress: active.filter((c) => c.loan && (c.loan.status === 'applied' || c.loan.status === 'sanctioned')).length,
    pendingDocs: active.filter((c) => c.documents.some((d) => d.status === 'pending') || c.kyc === 'pending').length,
    byStatus: Object.fromEntries(CLIENT_STATUSES.map((s) => [s, clients.filter((c) => c.status === s).length])) as Record<ClientStatus, number>,
  }
}

/** Monthly booking value for the last `months` months (oldest first) for the list sparkline. */
export function bookingsByMonth(clients: Pick<Client, 'bookedAt' | 'dealValue' | 'status'>[], now: Date, months = 6): number[] {
  const out = Array.from({ length: months }, () => 0)
  for (const c of clients) {
    if (c.status === 'cancelled') continue
    const d = new Date(c.bookedAt)
    const diff = (now.getFullYear() - d.getFullYear()) * 12 + now.getMonth() - d.getMonth()
    if (diff >= 0 && diff < months) out[months - 1 - diff] += c.dealValue ?? 0
  }
  return out
}

/** A client with no linked lead left (deleted) still shows; the lead link is hidden. */
export const leadOf = (leads: Lead[], c: Pick<Client, 'leadId'>) => leads.find((l) => l.id === c.leadId)
