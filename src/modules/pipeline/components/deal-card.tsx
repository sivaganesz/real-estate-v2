/**
 * A deal on the board (owner's pick, concept B1): the client's name with the lead-score ring, the buyer type in the
 * temperature colour, one requirement line, the next step as a chip (red when overdue, amber for today or when there
 * is none), and at the bottom the executive, the source, the ✦ conversion prediction and the days in stage. A red
 * left edge marks an overdue next step, an amber one a deal stuck past twice its stage target. The "Move to…" menu is
 * the no-drag way to change the stage.
 */
import type { ComponentProps, Ref } from 'react'
import { AlarmClock, ArrowRightLeft, CalendarClock, ExternalLink, Hourglass, MoreHorizontal, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { paths } from '@/app/paths'
import { ClientStatusPill, JourneyBar } from '@/components/domain/client-status-pill'
import { ScoreRing } from '@/components/shared/progress-ring'
import { UserAvatar } from '@/components/shared/user-avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { CLOSED_STAGES } from '@/domain/catalogue'
import type { PipelineStageKey } from '@/domain/types'
import { fmtTime, inrRange } from '@/lib/format'
import { isSameLocalDay } from '@/lib/dates'
import { configLabel } from '@/lib/matching'
import { stageTone, TONE } from '@/lib/tones'
import { cn } from '@/lib/utils'
import type { DealItem } from '../lib/pipeline'

export type DealCardProps = {
  deal: DealItem
  now: Date
  stages: PipelineStageKey[]
  canMove: boolean
  onMove: (to: PipelineStageKey) => void
  onOpen: () => void
  /** Phone: a visible "Move to…" button instead of the hover menu. */
  touch?: boolean
  onMoveSheet?: () => void
  /** The lifted copy under the pointer. */
  overlay?: boolean
  /** The card left behind while its copy is dragged. */
  ghost?: boolean
  dragRef?: Ref<HTMLDivElement>
  dragProps?: ComponentProps<'div'>
}

export function DealCard({ deal, now, stages, canMove, onMove, onOpen, touch, onMoveSheet, overlay, ghost, dragRef, dragProps }: DealCardProps) {
  const { t, i18n } = useTranslation(['pipeline', 'catalogue', 'domain'])
  const { lead } = deal
  const q = lead.requirement
  const open = !CLOSED_STAGES.includes(lead.stage)
  const next = deal.nextTask
  const overdue = !!next && next.dueAt < now.toISOString()
  const today = !!next && !overdue && isSameLocalDay(next.dueAt, now)
  const when = next
    ? isSameLocalDay(next.dueAt, now)
      ? t('pipeline:card.todayAt', { time: fmtTime(next.dueAt, i18n.language) })
      : new Intl.DateTimeFormat(i18n.language === 'ta' ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short' }).format(new Date(next.dueAt))
    : null
  const agingCls = deal.aging === 'danger' ? 'text-danger' : deal.aging === 'warning' ? 'text-warning' : 'text-muted-foreground'
  const pct = Math.round(deal.probability * 100)
  // one line for what they want: type · locality · BHK · budget (the property itself once one is booked)
  const budget = q.budgetMax || q.budgetMin ? inrRange(q.budgetMin, q.budgetMax, { upTo: t('domain:lead.upTo'), from: t('domain:lead.from') }) : ''
  const want = deal.property && !open
    ? deal.property.title
    : [q.propertyTypes[0] ? t(`catalogue:propertyType.${q.propertyTypes[0]}`) : '', q.localities[0] ?? q.cities[0] ?? '', q.configurations.map(configLabel).join(' / '), budget].filter(Boolean).join(' · ')

  return (
    <div
      ref={dragRef}
      {...dragProps}
      data-testid="deal-card"
      data-lead={lead.id}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('a,button,[role="menuitem"]')) return
        onOpen()
      }}
      className={cn(
        'group/card relative flex cursor-pointer flex-col rounded-xl border bg-card px-3 pt-2.5 pb-2 text-left shadow-card outline-none',
        'transition-[box-shadow,transform,opacity] duration-(--dur-fast) hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring',
        overdue ? 'border-l-[3px] border-l-danger' : deal.stalled ? 'border-l-[3px] border-l-warning' : '',
        canMove && !touch && 'cursor-grab active:cursor-grabbing',
        overlay && 'scale-[1.02] rotate-[1.5deg] cursor-grabbing shadow-lg motion-reduce:rotate-0 motion-reduce:scale-100',
        ghost && 'opacity-40',
        dragProps?.className,
      )}
    >
      <div className="flex min-w-0 items-start gap-2">
        <div className="min-w-0 flex-1">
          <Link
            to={paths.lead(lead.id)}
            className="block truncate text-sm font-semibold text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            onPointerDown={(e) => e.stopPropagation()}
          >
            {lead.name}
          </Link>
          <p className={cn('mt-0.5 inline-flex items-center gap-1 text-meta font-medium', TONE[deal.temperature].text)} title={t(`catalogue:temperature.${deal.temperature}`)}>
            <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
            {deal.owner ? t(`catalogue:classification.${deal.classification}`) : t('pipeline:card.unassigned')}
            <span className="sr-only">· {t(`catalogue:temperature.${deal.temperature}`)}</span>
          </p>
        </div>
        <ScoreRing score={deal.score} size={32} label={t('pipeline:card.scoreTip', { score: deal.score })} />
      </div>

      {want && <p className="mt-1.5 line-clamp-2 text-meta leading-snug text-muted-foreground" title={want}>{want}</p>}

      {next ? (
        <p
          className={cn('mt-2 flex max-w-full min-w-0 items-center gap-1.5 self-start rounded-md px-2 py-1 text-meta', overdue ? 'bg-danger-soft text-danger' : today ? 'bg-warning-soft text-warning' : 'bg-muted text-foreground')}
          title={overdue ? t('pipeline:card.overdue') : t('pipeline:card.nextFollowUp')}
          data-testid="deal-next"
        >
          {overdue ? <AlarmClock className="size-3 shrink-0" aria-hidden="true" /> : <CalendarClock className="size-3 shrink-0" aria-hidden="true" />}
          <span className="truncate"><span className="font-semibold">{when}</span> · {next.title}</span>
          {overdue && <span className="sr-only">{t('pipeline:card.overdue')}</span>}
        </p>
      ) : open ? (
        <p className="mt-2 self-start rounded-md bg-warning-soft px-2 py-1 text-meta font-semibold text-warning" data-testid="deal-next">{t('pipeline:card.noNextStep')}</p>
      ) : lead.stage === 'converted' && deal.clientStatus ? (
        <div className="mt-2 flex items-center gap-2" data-testid="deal-client">
          <span className="shrink-0 text-meta text-muted-foreground">{t('pipeline:card.client')}</span>
          <ClientStatusPill status={deal.clientStatus} />
          <JourneyBar status={deal.clientStatus} className="min-w-10 flex-1" />
        </div>
      ) : lead.stage === 'lost' ? (
        <p className="mt-2 flex min-w-0 items-center gap-1.5 self-start rounded-md bg-danger-soft px-2 py-1 text-meta text-danger" data-testid="deal-lost-area">
          <span className="font-semibold">{t(`pipeline:card.lostArea.${deal.lostArea ?? 'preSales'}`)}</span>
          {lead.lost && <span className="truncate">· {t(`catalogue:lostReason.${lead.lost.reason}`)}</span>}
        </p>
      ) : null}

      <div className="mt-2 flex items-center gap-2 border-t pt-2 text-meta text-muted-foreground">
        {deal.owner ? <UserAvatar name={deal.owner.name} size="xs" /> : <span className="size-6 shrink-0 rounded-full border border-dashed border-warning" aria-hidden="true" />}
        <span className="min-w-0 flex-1 truncate">{t(`catalogue:source.${lead.source}`)}</span>
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={-1} className="inline-flex items-center gap-0.5 font-semibold text-ai tabular-nums" data-testid="deal-prediction">
              <Sparkles className="size-3" aria-hidden="true" />{t('pipeline:card.prediction', { pct })}
            </span>
          </TooltipTrigger>
          <TooltipContent className="max-w-60">{t('pipeline:card.predictionTip', { pct, score: deal.score })}</TooltipContent>
        </Tooltip>
        <span className={cn('inline-flex items-center gap-0.5 font-medium tabular-nums', agingCls)} title={t('pipeline:card.daysTip', { days: deal.days, target: deal.target })} data-testid="days-badge">
          {deal.stalled ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <span tabIndex={-1} data-testid="stalled-marker" aria-label={t('pipeline:card.stalledTip', { days: deal.days, target: deal.target })} className="inline-flex"><AlarmClock className="size-3" aria-hidden="true" /></span>
              </TooltipTrigger>
              <TooltipContent className="max-w-60">{t('pipeline:card.stalledTip', { days: deal.days, target: deal.target })}</TooltipContent>
            </Tooltip>
          ) : <Hourglass className="size-3" aria-hidden="true" />}
          {t('pipeline:card.daysShort', { count: deal.days })}
        </span>
        {canMove && (touch ? (
          <Button variant="secondary" size="sm" className="h-7 px-2 text-meta" onClick={onMoveSheet} data-testid="move-to-button">
            <ArrowRightLeft />{t('pipeline:move.button')}
          </Button>
        ) : !overlay && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost" size="icon-sm" aria-label={t('pipeline:move.menuFor', { name: lead.name })}
                className="-mr-1 size-6 opacity-0 group-hover/card:opacity-100 group-focus-within/card:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100"
                onPointerDown={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                data-testid="deal-menu"
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>{t('pipeline:move.title')}</DropdownMenuLabel>
              {stages.filter((x) => x !== lead.stage).map((x) => (
                <DropdownMenuItem key={x} onSelect={() => onMove(x)}>
                  <span aria-hidden="true" className={cn('size-2 rounded-full', stageTone[x].solid)} />
                  {t(`catalogue:stage.${x}`)}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={onOpen}><ExternalLink />{t('pipeline:card.open')}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ))}
      </div>
    </div>
  )
}
