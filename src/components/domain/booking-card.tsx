/**
 * The booking at a glance, read from the one Client record: on the lead page (shows the property) and on the property
 * page (shows the client and the lead). Status, deal value, booking amount, booked date and document progress all come
 * from the client, so the Leads, Clients and Properties pages show the same booking.
 */
import { ArrowUpRight, Handshake } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { paths } from '@/app/paths'
import { KeyValueGrid } from '@/components/shared/key-value-grid'
import { SectionCard } from '@/components/shared/section-card'
import { Button } from '@/components/ui/button'
import type { Client } from '@/domain/types'
import { useWholeDb } from '@/hooks/use-db'
import { usePermission } from '@/hooks/use-permission'
import { fmtDate, inr } from '@/lib/format'
import { ClientStatusPill } from './client-status-pill'
import { AvailabilityPill } from './property-pills'

export function BookingCard({ client: c, show }: { client: Client; show: 'property' | 'client' }) {
  const { t, i18n } = useTranslation(['clients', 'common'])
  const db = useWholeDb()
  const { can } = usePermission()
  const property = c.propertyId ? db.properties.find((p) => p.id === c.propertyId) : undefined
  const lead = db.leads.find((l) => l.id === c.leadId)
  const canClient = can('client.view', c)
  const canLead = lead ? can('lead.view', lead) : false
  const verified = c.documents.filter((d) => d.status === 'verified').length
  const costs = db.settings.costs
  const costBreakup = c.dealValue
    ? {
        stamp: Math.round((c.dealValue * costs.stampDutyPct) / 100),
        reg: Math.round((c.dealValue * costs.registrationPct) / 100),
        other: Math.round((c.dealValue * costs.otherPct) / 100),
      }
    : undefined
  const estimatedAllIn = costBreakup && c.dealValue ? c.dealValue + costBreakup.stamp + costBreakup.reg + costBreakup.other : undefined

  return (
    <SectionCard
      title={<span className="flex flex-wrap items-center gap-2">{t('clients:booking.title')}<ClientStatusPill status={c.status} /></span>}
      icon={Handshake} data-testid="booking-card"
      action={canClient ? <Button asChild variant="secondary" size="sm"><Link to={paths.client(c.id)} data-testid="booking-open-client">{t('clients:booking.openClient')}<ArrowUpRight /></Link></Button> : undefined}
    >
      {c.status === 'cancelled' && <p className="mb-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{t('clients:booking.cancelled')}</p>}
      <KeyValueGrid columns={2} items={[
        show === 'property'
          ? {
            key: 'p', label: t('clients:booking.property'),
            value: property
              ? <span className="flex flex-wrap items-center gap-1.5"><Link className="font-medium text-primary hover:underline" to={paths.property(property.id)}>{property.title}</Link><AvailabilityPill status={property.status} /></span>
              : t('clients:booking.noProperty'),
          }
          : {
            key: 'c', label: t('clients:booking.client'),
            value: canClient ? <Link className="font-medium text-primary hover:underline" to={paths.client(c.id)}>{c.name}</Link> : c.name,
          },
        show === 'client' && lead ? { key: 'l', label: t('clients:booking.lead'), value: canLead ? <Link className="text-primary hover:underline" to={paths.lead(lead.id)}>{lead.id}</Link> : lead.id } : { key: 'l', label: '', value: '' },
        { key: 'v', label: t('clients:booking.value'), value: <span className="tabular-nums">{c.dealValue ? inr(c.dealValue) : '—'}</span> },
        { key: 'b', label: t('clients:booking.token'), value: <span className="tabular-nums">{c.bookingAmount ? inr(c.bookingAmount) : '—'}</span> },
        { key: 'd', label: t('clients:booking.date'), value: fmtDate(c.bookedAt, i18n.language) },
        { key: 'docs', label: t('clients:booking.docs'), value: c.documents.length ? t('clients:booking.docsValue', { verified, total: c.documents.length }) : '—' },
      ]} />
      {costBreakup && estimatedAllIn !== undefined && c.dealValue && (
        <div className="mt-3 rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground" data-testid="cost-sheet-preview">
          <div className="flex flex-wrap items-center justify-between gap-2 font-medium text-foreground">
            <span>{t('clients:booking.costSheet')}</span>
            <span className="tabular-nums">{t('clients:booking.costTotal')}: {inr(estimatedAllIn)}</span>
          </div>
          <p className="mt-0.5 tabular-nums">
            {t('clients:booking.costBreakup', {
              base: inr(c.dealValue),
              stamp: costs.stampDutyPct,
              stampAmt: inr(costBreakup.stamp),
              reg: costs.registrationPct,
              regAmt: inr(costBreakup.reg),
              other: costs.otherPct,
              otherAmt: inr(costBreakup.other),
            })}
          </p>
        </div>
      )}
    </SectionCard>
  )
}
