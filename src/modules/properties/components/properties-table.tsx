/** The Properties table view (DESIGN_SYSTEM §11.7): thumbnail + title, place, type, area, price, ₹/sq ft, matching leads, status, listing health, row actions. */
import type { ReactNode } from 'react'
import { Bath, BedDouble, Building2, Pencil, Ruler, Target } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { paths } from '@/app/paths'
import { AvailabilityPill } from '@/components/domain/property-pills'
import { DataTable, type Column, type TableSort } from '@/components/shared/data-table'
import { Button } from '@/components/ui/button'
import type { Property } from '@/domain/types'
import { useDb } from '@/hooks/use-db'
import { usePermission } from '@/hooks/use-permission'
import { inrShort, num } from '@/lib/format'
import { configLabel } from '@/lib/matching'
import { coverPhoto, listingScore, pricePerSqft, primaryAreaSqft } from '@/lib/property'
import { TONE, scoreTone } from '@/lib/tones'
import { cn } from '@/lib/utils'
import { familyOf } from '@/domain/catalogue'
import { MatchCount } from './match-count'

export function PropertiesTable({ rows, matchCounts, selected, onSelectedChange, sort, onSort, empty }: {
  rows: Property[]
  /** Matching open leads per property id; null when the property is not offered in matching. */
  matchCounts: ReadonlyMap<string, number | null>
  selected: ReadonlySet<string>
  onSelectedChange: (s: Set<string>) => void
  sort: TableSort | null
  onSort: (key: string) => void
  empty: ReactNode
}) {
  const { t } = useTranslation(['properties', 'catalogue'])
  const navigate = useNavigate()
  const { can, explain } = usePermission()
  // who booked it: the live client booking on each property (Clients page), shown under Booked / Sold
  const clients = useDb((db) => db.clients)
  const bookedBy = new Map(clients.filter((c) => c.propertyId && c.status !== 'cancelled').map((c) => [c.propertyId!, c]))
  const columns: Column<Property>[] = [
    {
      key: 'title', header: t('properties:table.property'), cell: (p) => {
        const cover = coverPhoto(p)
        return (
          <span className="flex min-w-0 items-center gap-3">
            {/* on phones the table opens by default: no thumbnail and a narrower title, so price and status stay in view */}
            {cover ? <img src={cover.url} alt="" className="size-10 shrink-0 rounded-md object-cover max-sm:hidden" /> : <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary max-sm:hidden"><Building2 className="size-4" aria-hidden="true" /></span>}
            <span className="min-w-0">
              <Link to={paths.property(p.id)} onClick={(e) => e.stopPropagation()} className="block max-w-40 truncate font-medium hover:underline sm:max-w-52 2xl:max-w-72">{p.title}</Link>
              <span className="block max-w-40 truncate text-meta text-muted-foreground sm:max-w-52 2xl:max-w-72">{p.id}{p.listing !== 'live' ? ` · ${t(`catalogue:listing.${p.listing}`)}` : ''}<span className="lg:hidden"> · {p.location.locality}</span></span>
              {/* below md the Status column is hidden: the pill sits under the title instead */}
              <AvailabilityPill status={p.status} className="mt-1 md:hidden" />
            </span>
          </span>
        )
      },
    },
    { key: 'place', header: t('properties:table.place'), hideBelow: 'lg', cell: (p) => <span className="block max-w-28 truncate 2xl:max-w-40">{p.location.locality}<span className="block text-meta text-muted-foreground">{p.location.city}</span></span> },
    { key: 'type', header: t('properties:table.type'), hideBelow: 'lg', cell: (p) => <span>{p.configuration ? `${configLabel(p.configuration)} · ` : ''}{t(`catalogue:propertyType.${p.type}`)}</span> },
    {
      // the area, and under it what matters for the type: bedrooms and bathrooms for flats and houses, the plot's
      // length × width for plots (or the plot size in its own unit, e.g. acres, when that is not sq ft)
      key: 'area', header: t('properties:table.area'), align: 'right', sortable: true, hideBelow: 'xl', cell: (p) => {
        const area = primaryAreaSqft(p)
        const fam = familyOf(p.type)
        let detail: ReactNode = null
        if (fam === 'flat' || fam === 'house') {
          const beds = p.bedrooms
          const label = [beds ? t('properties:table.bedrooms', { count: beds }) : p.configuration ? configLabel(p.configuration) : '', p.bathrooms ? t('properties:table.bathrooms', { count: p.bathrooms }) : ''].filter(Boolean).join(' · ')
          if (beds || p.configuration || p.bathrooms) {
            detail = (
              <span className="flex items-center justify-end gap-2.5" title={label} aria-label={label}>
                {(beds || p.configuration) && <span className="inline-flex items-center gap-1"><BedDouble className="size-3.5" aria-hidden="true" />{beds ?? (p.configuration ? configLabel(p.configuration) : '')}</span>}
                {p.bathrooms ? <span className="inline-flex items-center gap-1"><Bath className="size-3.5" aria-hidden="true" />{p.bathrooms}</span> : null}
              </span>
            )
          }
        } else if (fam === 'plot' || fam === 'land') {
          const { plotLengthFt: l, plotWidthFt: w, plot, plotUnit } = p.area
          const text = l && w ? t('properties:table.plotDims', { length: num(l), width: num(w) }) : plot && plotUnit && plotUnit !== 'sqft' ? `${num(plot)} ${t(`catalogue:areaUnit.${plotUnit}`)}` : ''
          if (text) detail = <span className="inline-flex items-center justify-end gap-1" title={text}><Ruler className="size-3.5" aria-hidden="true" />{text}</span>
        }
        return (
          <span className="flex flex-col items-end gap-0.5 whitespace-nowrap tabular-nums">
            <span>{area ? num(area) : ''}</span>
            {detail && <span className="text-meta text-muted-foreground">{detail}</span>}
          </span>
        )
      },
    },
    { key: 'price', header: t('properties:table.price'), align: 'right', sortable: true, cell: (p) => <span className="font-semibold whitespace-nowrap tabular-nums">{p.price ? inrShort(p.price) : t('domain:property.onRequest')}</span> },
    { key: 'ppsf', header: t('properties:table.ppsf'), align: 'right', hideBelow: 'lg', cell: (p) => <span className="text-muted-foreground tabular-nums">{pricePerSqft(p) ? `₹${num(pricePerSqft(p))}` : ''}</span> },
    { key: 'matches', header: t('properties:table.matches'), align: 'right', hideBelow: 'md', cell: (p) => <MatchCount property={p} count={matchCounts.get(p.id) ?? null} variant="cell" /> },
    {
      key: 'status', header: t('properties:table.status'), hideBelow: 'md', cell: (p) => {
        const c = (p.status === 'booked' || p.status === 'sold') ? bookedBy.get(p.id) : undefined
        return (
          <span className="flex flex-col items-start gap-0.5">
            <AvailabilityPill status={p.status} />
            {c && (can('client.view', c)
              ? <Link to={paths.client(c.id)} onClick={(e) => e.stopPropagation()} className="max-w-36 truncate text-meta text-muted-foreground hover:text-foreground hover:underline" data-testid="property-booked-by">{c.name}</Link>
              : <span className="max-w-36 truncate text-meta text-muted-foreground" data-testid="property-booked-by">{c.name}</span>)}
          </span>
        )
      },
    },
    {
      key: 'health', header: t('properties:table.health'), hideBelow: 'xl', cell: (p) => {
        const s = listingScore(p).score
        // how complete the listing is: a short bar and the percentage, in the score tone (70+ green, 40+ amber, else grey)
        const tone = TONE[scoreTone(s)]
        const label = t('properties:table.healthLabel', { score: s })
        return (
          <span role="img" aria-label={label} title={label} className="flex items-center gap-2 whitespace-nowrap">
            <span aria-hidden="true" className="h-1.5 w-10 shrink-0 overflow-hidden rounded-full bg-muted">
              <span className={cn('block h-full rounded-full', tone.solid)} style={{ width: `${Math.max(0, Math.min(100, s))}%` }} />
            </span>
            <span aria-hidden="true" className={cn('w-8 text-right text-meta font-medium tabular-nums', tone.text)}>{s}%</span>
          </span>
        )
      },
    },
  ]
  return (
    <DataTable
      rows={rows} columns={columns} rowKey={(p) => p.id} label={t('properties:table.label')} rowLabel={(p) => p.title}
      onRowClick={(p) => navigate(paths.property(p.id))}
      sort={sort} onSort={onSort} selected={selected} onSelectedChange={onSelectedChange}
      empty={empty}
      rowActions={(p) => (
        <span className="flex items-center gap-1">
          <Button asChild variant="ghost" size="icon-sm" title={t('properties:actions.findBuyers')}><Link to={paths.matching({ property: p.id })} aria-label={t('properties:actions.findBuyersFor', { title: p.title })} onClick={(e) => e.stopPropagation()}><Target /></Link></Button>
          {can('property.edit', p) ? (
            <Button asChild variant="ghost" size="icon-sm" title={t('properties:actions.edit')}><Link to={paths.editProperty(p.id)} aria-label={t('properties:actions.editTitle', { title: p.title })} onClick={(e) => e.stopPropagation()}><Pencil /></Link></Button>
          ) : can('property.edit') && (
            // the role edits listings, just not this one (CONVENTIONS §6: disable with the reason, don't hide)
            <span title={t(explain('property.edit').reasonKey, explain('property.edit').params)} onClick={(e) => e.stopPropagation()}>
              <Button variant="ghost" size="icon-sm" disabled aria-label={t('properties:actions.editTitle', { title: p.title })}><Pencil /></Button>
            </span>
          )}
        </span>
      )}
    />
  )
}
