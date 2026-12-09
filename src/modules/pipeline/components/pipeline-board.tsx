/**
 * The kanban (DESIGN_SYSTEM §11.5): one column per enabled stage up to Negotiation, in a horizontally scrolling well,
 * then the closed stages apart from the active pipeline: Booked, Won (each client's journey step) and Lost (lost
 * before or after a booking). Every column folds to a narrow strip and back; the active ones start open, the closed
 * three start folded, and a reload resets it. All three closed stages start collapsed to a narrow strip with the count; they still
 * take drops, and open with a click. Drag with the
 * pointer, or with the keyboard (Space to lift, ←/→ to change column, Space to drop, Esc to cancel) with spoken
 * announcements. The board never changes data itself: a drop calls `onMove`, and the page decides whether the move
 * needs a dialog (Lost / Booked / Won). Until a move is saved the card stays where it was, so Cancel "returns" it.
 */
import { useMemo, useRef, useState, type ReactNode } from 'react'
import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCenter, pointerWithin, useDraggable, useDroppable, useSensor, useSensors,
  type Announcements, type CollisionDetection, type DragEndEvent, type DragStartEvent, type KeyboardCoordinateGetter, type UniqueIdentifier,
} from '@dnd-kit/core'
import { AlarmClock, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { paths } from '@/app/paths'
import { Button } from '@/components/ui/button'
import type { ID, Lead, PipelineStageKey } from '@/domain/types'
import { usePermission } from '@/hooks/use-permission'
import { useReducedMotion } from '@/hooks/use-reduced-motion'
import { inrShort } from '@/lib/format'
import { stageTone } from '@/lib/tones'
import { cn } from '@/lib/utils'
import { sortColumn, type ColumnSummary, type DealItem } from '../lib/pipeline'
import { DealCard } from './deal-card'
import { STAGE_STYLE } from './stage-style'

const ARROWS = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']
/** Stages that close or book a deal: shown after the active pipeline, apart from it. */
const CLOSING: PipelineStageKey[] = ['booked', 'converted', 'lost']

/** Keyboard dragging jumps a whole column per arrow key (the default 25 px steps are useless on a wide board). */
const columnCoordinates: KeyboardCoordinateGetter = (event, { context: { active, droppableRects, droppableContainers, collisionRect } }) => {
  if (!ARROWS.includes(event.code)) return undefined
  event.preventDefault()
  if (!active || !collisionRect) return undefined
  // columns left to right (the closed ones come last)
  const cols = droppableContainers.getEnabled()
    .map((c) => droppableRects.get(c.id))
    .filter((r): r is NonNullable<typeof r> => !!r)
    .sort((a, b) => a.left - b.left)
  if (!cols.length) return undefined
  const cx = collisionRect.left + collisionRect.width / 2
  let i = cols.findIndex((r) => cx >= r.left && cx <= r.left + r.width)
  if (i < 0) i = cols.reduce((best, r, k) => (Math.abs(r.left - cx) < Math.abs(cols[best].left - cx) ? k : best), 0)
  const step = event.code === 'ArrowRight' || event.code === 'ArrowDown' ? 1 : -1
  const next = cols[Math.max(0, Math.min(cols.length - 1, i + step))]
  return { x: next.left + (next.width - collisionRect.width) / 2, y: next.top + Math.min(56, next.height / 2) }
}

/** The pointer decides when it is inside a column; the keyboard (no pointer) falls back to the nearest column. */
const collision: CollisionDetection = (args) => {
  const within = pointerWithin(args)
  return within.length ? within : closestCenter(args)
}

export function PipelineBoard({ stages, deals, summaries, now, onMove, onOpen }: {
  stages: PipelineStageKey[]
  deals: DealItem[]
  summaries: ColumnSummary[]
  now: Date
  onMove: (lead: Lead, to: PipelineStageKey) => void
  onOpen: (lead: Lead) => void
}) {
  const { t } = useTranslation(['pipeline', 'catalogue'])
  const { can } = usePermission()
  const reduced = useReducedMotion()
  const scrollRef = useRef<HTMLDivElement>(null)
  const [activeId, setActiveId] = useState<ID | null>(null)
  // which stages are folded: the active ones start open, Booked / Won / Lost folded; not kept across a reload
  const [folded, setFolded] = useState<Record<string, boolean>>({ booked: true, converted: true, lost: true })
  const setFold = (stage: PipelineStageKey, v: boolean) => setFolded((o) => ({ ...o, [stage]: v }))
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: columnCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] },
    }),
  )
  const byId = useMemo(() => new Map(deals.map((d) => [d.lead.id, d])), [deals])
  const byStage = useMemo(() => {
    const m = new Map<PipelineStageKey, DealItem[]>(stages.map((s) => [s, []]))
    for (const d of deals) m.get(d.lead.stage)?.push(d)
    for (const [k, v] of m) m.set(k, sortColumn(v))
    return m
  }, [deals, stages])
  const active = activeId ? byId.get(activeId) : undefined
  const upTo = stages.indexOf('negotiation')
  const columns = upTo >= 0 ? stages.slice(0, upTo + 1).filter((x) => !CLOSING.includes(x)) : stages.filter((x) => !CLOSING.includes(x))
  const closing = stages.filter((x) => CLOSING.includes(x))
  const stageName = (id: UniqueIdentifier | undefined) => (id ? t(`catalogue:stage.${String(id)}`) : '')
  const nameOf = (id: UniqueIdentifier) => byId.get(String(id))?.lead.name ?? ''
  const canMove = (lead: Lead) => can('lead.moveStage', lead)

  const renderStage = (stage: PipelineStageKey, closed: boolean) => folded[stage] ? (
    <CollapsedColumn key={stage} stage={stage} closed={closed} deals={byStage.get(stage) ?? []} activeId={activeId} activeFrom={active?.lead.stage} onOpen={() => setFold(stage, false)} />
  ) : (
    <Column
      key={stage}
      stage={stage}
      closed={closed}
      onToggle={() => setFold(stage, true)}
      summary={summaries.find((x) => x.stage === stage)}
      deals={byStage.get(stage) ?? []}
      activeId={activeId}
      activeFrom={active?.lead.stage}
      renderCard={(d) => (
        <DraggableCard
          key={d.lead.id} deal={d} now={now} stages={stages} canMove={canMove(d.lead)} ghost={activeId === d.lead.id}
          onMove={(to) => onMove(d.lead, to)} onOpen={() => onOpen(d.lead)}
        />
      )}
      showAdd={stage === 'new' && can('lead.create')}
    />
  )

  const announcements: Announcements = {
    onDragStart: ({ active: a }) => t('pipeline:dnd.start', { name: nameOf(a.id), stage: stageName(byId.get(String(a.id))?.lead.stage) }),
    onDragOver: ({ active: a, over }) => (over ? t('pipeline:dnd.over', { name: nameOf(a.id), stage: stageName(over.id) }) : t('pipeline:dnd.outside', { name: nameOf(a.id) })),
    onDragEnd: ({ active: a, over }) => (over ? t('pipeline:dnd.end', { name: nameOf(a.id), stage: stageName(over.id) }) : t('pipeline:dnd.cancel', { name: nameOf(a.id) })),
    onDragCancel: ({ active: a }) => t('pipeline:dnd.cancel', { name: nameOf(a.id) }),
  }

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id))
  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null)
    const d = byId.get(String(e.active.id))
    const to = e.over?.id as PipelineStageKey | undefined
    if (d && to && to !== d.lead.stage) onMove(d.lead, to)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
      accessibility={{ announcements, screenReaderInstructions: { draggable: t('pipeline:dnd.instructions') } }}
    >
      <div className="flex items-center justify-end gap-1 pb-1.5">
        <Button type="button" variant="outline" size="icon-sm" className="size-7 rounded-full" onClick={() => scrollRef.current?.scrollBy({ left: -260, behavior: 'smooth' })} aria-label="Scroll board left">
          <ChevronLeft className="size-4" />
        </Button>
        <Button type="button" variant="outline" size="icon-sm" className="size-7 rounded-full" onClick={() => scrollRef.current?.scrollBy({ left: 260, behavior: 'smooth' })} aria-label="Scroll board right">
          <ChevronRight className="size-4" />
        </Button>
      </div>
      <div
        ref={scrollRef}
        className="-mx-4 overflow-x-auto bg-canvas px-4 pb-4 md:mr-0 md:-ml-6 md:pr-0 md:pl-6"
        role="region"
        aria-label={t('pipeline:board.label')}
        data-testid="pipeline-board"
      >
        <div className="flex min-h-[28rem] gap-3">
          {columns.map((stage) => renderStage(stage, false))}
          {closing.length > 0 && (
            <div className="flex shrink-0 gap-3 border-l border-dashed border-border-strong/60 pl-3" role="group" aria-label={t('pipeline:board.closed')} data-testid="pipeline-closed">
              {closing.map((stage) => renderStage(stage, true))}
            </div>
          )}
        </div>
      </div>
      <DragOverlay dropAnimation={reduced ? null : { duration: 200, easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)' }}>
        {active ? <DealCard deal={active} now={now} stages={stages} canMove onMove={() => undefined} onOpen={() => undefined} overlay /> : null}
      </DragOverlay>
    </DndContext>
  )
}

function Column({ stage, summary, deals, renderCard, activeId, activeFrom, showAdd, closed, onToggle }: {
  stage: PipelineStageKey
  closed?: boolean
  onToggle?: () => void
  summary?: ColumnSummary
  deals: DealItem[]
  renderCard: (d: DealItem) => ReactNode
  activeId: ID | null
  activeFrom?: PipelineStageKey
  showAdd: boolean
}) {
  const { t } = useTranslation(['pipeline', 'catalogue'])
  const { setNodeRef, isOver } = useDroppable({ id: stage })
  const style = STAGE_STYLE[stage]
  const dropTarget = isOver && !!activeId && activeFrom !== stage
  const sharePct = Math.round((summary?.share ?? 0) * 100)
  return (
    <section
      id={`pipeline-col-${stage}`}
      ref={setNodeRef}
      aria-label={t('pipeline:board.column', { stage: t(`catalogue:stage.${stage}`), count: deals.length })}
      data-testid={`pipeline-column-${stage}`}
      className={cn(
        'flex w-[228px] min-w-[220px] flex-1 shrink-0 flex-col overflow-hidden rounded-xl transition-shadow duration-(--dur-fast) 2xl:max-w-[280px]',
        style.wash,
        dropTarget && cn('ring-2', style.dropRing),
      )}
    >
      <div className={cn('h-[3px] w-full', style.bar)} aria-hidden="true" />
      <header className="sticky top-0 flex flex-col gap-1.5 px-3 pt-2.5 pb-2">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className={cn('size-2 shrink-0 rounded-full', stageTone[stage].solid)} />
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold" title={t(`catalogue:stage.${stage}`)}>{closed ? t(`catalogue:stageShort.${stage}`) : t(`catalogue:stage.${stage}`)}</h2>
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-card px-1.5 text-meta font-semibold tabular-nums shadow-xs">{deals.length}</span>
          {onToggle && (
            <Button variant="ghost" size="icon-sm" className="-mr-1 size-6" onClick={onToggle} aria-expanded aria-label={t('pipeline:board.collapse', { stage: t(`catalogue:stage.${stage}`) })} data-testid={`collapse-${stage}`}>
              <ChevronLeft />
            </Button>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 text-meta text-muted-foreground">
          <span className="font-semibold text-foreground tabular-nums" title={t('pipeline:board.share', { pct: sharePct })}>{inrShort(summary?.value ?? 0)}</span>
          {stage === 'lost' && deals.length > 0 && (
            <span>{t('pipeline:board.lostSplit', { pre: deals.filter((d) => d.lostArea !== 'postSales').length, post: deals.filter((d) => d.lostArea === 'postSales').length })}</span>
          )}
          {!closed && summary?.avgScore != null && (
            <span className="inline-flex items-center gap-1.5" title={t('pipeline:board.avgLabel', { n: summary.avgScore })}>
              {t('pipeline:board.avg')}
              <span className="h-1.5 w-11 overflow-hidden rounded-full bg-card/80" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={summary.avgScore} aria-label={t('pipeline:board.avgLabel', { n: summary.avgScore })}>
                <span className={cn('block h-full rounded-full', summary.avgScore >= 70 ? 'bg-success' : summary.avgScore >= 40 ? 'bg-warning' : 'bg-danger')} style={{ width: `${Math.max(4, summary.avgScore)}%` }} />
              </span>
              <span className="font-semibold text-foreground tabular-nums">{summary.avgScore}</span>
            </span>
          )}
        </div>
        {!!summary?.stuck && (
          <span className="inline-flex items-center gap-1 self-start rounded-full border border-warning/40 bg-warning-soft px-2 py-0.5 text-meta font-semibold text-warning" data-testid="column-stuck">
            <AlarmClock className="size-3" aria-hidden="true" />{t('pipeline:board.stuck', { count: summary.stuck })}
          </span>
        )}
      </header>
      <div className="flex max-h-[calc(100dvh-16rem)] min-h-24 flex-1 flex-col gap-2 overflow-y-auto p-2 pt-0" data-testid={closed ? `pipeline-drop-${stage}` : undefined}>
        {dropTarget && <div className={cn('h-20 shrink-0 rounded-lg border-2 border-dashed bg-card/40', style.border)} aria-hidden="true" />}
        {deals.map(renderCard)}
        {!deals.length && !dropTarget && (
          <p className="rounded-lg border border-dashed border-border-strong/70 px-3 py-6 text-center text-meta text-muted-foreground">{t('pipeline:board.dropHere')}</p>
        )}
        {showAdd && (
          <Button asChild variant="ghost" size="sm" className="justify-start text-muted-foreground">
            <Link to={paths.newLead()}><Plus />{t('pipeline:board.addLead')}</Link>
          </Button>
        )}
      </div>
    </section>
  )
}

/** A closed stage folded to a narrow strip: the stage name running down, the count, and a button to open it. It
 * still takes drops (a booking, a win or a loss asks for its details as before). */
function CollapsedColumn({ stage, closed, deals, activeId, activeFrom, onOpen }: {
  stage: PipelineStageKey; closed?: boolean; deals: DealItem[]; activeId: ID | null; activeFrom?: PipelineStageKey; onOpen: () => void
}) {
  const { t } = useTranslation(['pipeline', 'catalogue'])
  const { setNodeRef, isOver } = useDroppable({ id: stage })
  const style = STAGE_STYLE[stage]
  const dropTarget = isOver && !!activeId && activeFrom !== stage
  const name = closed ? t(`catalogue:stageShort.${stage}`) : t(`catalogue:stage.${stage}`)
  return (
    <section
      ref={setNodeRef}
      aria-label={t('pipeline:board.column', { stage: name, count: deals.length })}
      data-testid={`pipeline-column-${stage}`}
      className={cn('flex w-14 shrink-0 flex-col items-center overflow-hidden rounded-xl transition-shadow duration-(--dur-fast)', style.wash, dropTarget && cn('ring-2', style.dropRing))}
    >
      <div className={cn('h-[3px] w-full', style.bar)} aria-hidden="true" />
      <Button variant="secondary" size="icon-sm" className="mt-2 size-7" onClick={onOpen} aria-expanded={false} aria-label={t('pipeline:board.expand', { stage: name })} data-testid={`expand-${stage}`}>
        <ChevronRight />
      </Button>
      <div className="flex w-full flex-1 flex-col items-center gap-2 py-3" data-testid={`pipeline-drop-${stage}`}>
        <span className={cn('rounded-full px-1 py-2.5 text-meta font-semibold text-white [writing-mode:vertical-rl]', style.bar)}>{name}</span>
        <span className="text-meta font-semibold text-muted-foreground tabular-nums">{deals.length}</span>
      </div>
    </section>
  )
}

/** A card the board can drag (pointer or keyboard). */
function DraggableCard(props: Omit<Parameters<typeof DealCard>[0], 'dragRef' | 'dragProps'>) {
  const { t } = useTranslation('pipeline')
  const { attributes, listeners, setNodeRef } = useDraggable({ id: props.deal.lead.id, disabled: !props.canMove })
  return (
    <DealCard
      {...props}
      dragRef={setNodeRef}
      dragProps={{ ...attributes, ...listeners, 'aria-roledescription': t('dnd.roleDescription'), 'aria-label': t('dnd.cardLabel', { name: props.deal.lead.name }) }}
    />
  )
}
