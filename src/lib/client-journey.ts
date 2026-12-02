/**
 * The client journey after booking: Booked → Agreement → Loan processing → Registered → Converted (or Cancelled), the
 * next step a user can move a client to, the documents progress and what still needs doing. Pure; shared by the Clients
 * module and the Today page.
 */
import type { Client, Property } from '@/domain/types'

export type ClientStatus = Client['status']
export const CLIENT_FLOW: ClientStatus[] = ['booked', 'agreement', 'loanProcessing', 'registered', 'converted']

/** Position in the journey (0–4), or -1 when cancelled. */
export const flowStep = (s: ClientStatus) => CLIENT_FLOW.indexOf(s)

/** The next step a user can move the client to (none at the end or when cancelled). */
export function nextStatus(s: ClientStatus): ClientStatus | undefined {
  const i = flowStep(s)
  return i >= 0 && i < CLIENT_FLOW.length - 1 ? CLIENT_FLOW[i + 1] : undefined
}

export function docsProgress(c: Pick<Client, 'documents'>): { verified: number; received: number; pending: number; total: number; pct: number } {
  const total = c.documents.length
  const verified = c.documents.filter((d) => d.status === 'verified').length
  const received = c.documents.filter((d) => d.status === 'received').length
  return { verified, received, pending: total - verified - received, total, pct: total ? Math.round(((verified + received * 0.5) / total) * 100) : 0 }
}

/** What still needs doing, most urgent first: KYC, pending documents, loan, then the next journey step. */
export type ClientTodo = 'kyc' | 'documents' | 'loan' | 'agreement' | 'registration' | 'handover'
export function clientTodos(c: Client): ClientTodo[] {
  if (c.status === 'cancelled' || c.status === 'converted') return []
  const out: ClientTodo[] = []
  if (c.kyc === 'pending') out.push('kyc')
  if (c.documents.some((d) => d.status === 'pending')) out.push('documents')
  if (c.loan && (c.loan.status === 'applied' || c.loan.status === 'notApplied') && c.loan.bank) out.push('loan')
  if (c.status === 'booked') out.push('agreement')
  else if (c.status === 'agreement' || c.status === 'loanProcessing') out.push('registration')
  else if (c.status === 'registered') out.push('handover')
  return out
}

/**
 * The clients the Clients page lists (and Today counts): those whose booked property is in our inventory. A client with
 * no property (a sale recorded without one) keeps its record, lead and history; it is just not listed.
 */
export function listedClients<C extends Pick<Client, 'propertyId'>>(clients: C[], properties: Pick<Property, 'id'>[]): C[] {
  const ids = new Set(properties.map((p) => p.id))
  return clients.filter((c) => !!c.propertyId && ids.has(c.propertyId))
}
