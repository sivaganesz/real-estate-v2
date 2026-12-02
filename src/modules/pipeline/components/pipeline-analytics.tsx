/**
 * The stage analytics strip (master prompt §11 "conversion analytics per stage and stage-wise drop-off"): one tile per stage with the conversion to the next
 * stage, the drop-off and the average days spent there against the stage target.
 * The tiles share the row equally, so all stages fit on a desktop; where they cannot (tablet, phone) the row scrolls
 * sideways and a fade with a chevron on the clipped edge shows there is more.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight, Hourglass } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { PipelineStageKey } from '@/domain/types'
import { stageTone } from '@/lib/tones'
import { cn } from '@/lib/utils'
import type { StageAnalytics } from '../lib/pipeline'

/** Which edges of a horizontally scrolling element hide content; follows scrolling and resizing. */
function useScrollEdges() {
  const ref = useRef<HTMLOListElement>(null)
  const [edges, setEdges] = useState({ start: false, end: false })
  const update = useCallback(() => {
    const el = ref.current
    if (!el) return
    const start = el.scrollLeft > 1
    const end = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
    setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }))
  }, [])
  useEffect(() => {
    const el = ref.current
    if (!el) return
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    ro?.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      ro?.disconnect()
    }
  }, [update])
  return { ref, edges }
}

export function StageAnalyticsStrip({ rows, targets, onPick }: {
  rows: StageAnalytics[]
  targets: Partial<Record<PipelineStageKey, number>>
  onPick: (stage: PipelineStageKey) => void
}) {
  const { t } = useTranslation(['pipeline', 'catalogue'])
  const path = rows.filter((r) => r.stage !== 'lost')
  const lost = rows.find((r) => r.stage === 'lost')
  const { ref, edges } = useScrollEdges()
  const nudge = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' })
  return (
    <section aria-labelledby="pipeline-analytics-title" className="rounded-lg border bg-card p-4 shadow-card" data-testid="stage-analytics">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="pipeline-analytics-title" className="text-base font-semibold">{t('pipeline:analytics.title')}</h2>
        <p className="text-meta text-muted-foreground">
          {lost ? t('pipeline:analytics.lost', { count: lost.reached }) : null}
        </p>
      </div>
      <div className="relative">
        <ol
          ref={ref}
          className="grid snap-x auto-cols-[minmax(7.75rem,1fr)] grid-flow-col gap-4 overflow-x-auto pb-1"
          data-testid="stage-analytics-row"
        >
          {path.map((r, i) => {
            const target = targets[r.stage] ?? 0
            const slow = r.avgDays !== null && target > 0 && r.avgDays > target
            return (
              <li key={r.stage} className="relative flex snap-start">
                <button
                  type="button"
                  onClick={() => onPick(r.stage)}
                  className="flex w-full min-w-0 flex-col gap-1 rounded-md border bg-background/60 p-2.5 text-left transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  aria-label={r.conversionPct == null || r.avgDays == null
                    ? t('pipeline:analytics.tileLabelNoData', { stage: t(`catalogue:stage.${r.stage}`), reached: r.reached })
                    : t('pipeline:analytics.tileLabel', { stage: t(`catalogue:stage.${r.stage}`), reached: r.reached, conv: r.conversionPct, days: r.avgDays })}
                >
                  <span className="flex items-center gap-1.5 text-meta font-medium">
                    <span className={cn('size-2 shrink-0 rounded-full', stageTone[r.stage].solid)} aria-hidden="true" />
                    <span className="min-w-0 break-words">{t(`catalogue:stageShort.${r.stage}`)}</span>
                  </span>
                  <span className="text-lg font-semibold tabular-nums">{r.reached}</span>
                  <span className="text-micro text-muted-foreground">{t('pipeline:analytics.reached')}</span>
                  {r.conversionPct !== null ? (
                    <span className="mt-1 flex flex-col text-meta tabular-nums">
                      <span className="font-semibold text-success">{t('pipeline:analytics.conv', { pct: r.conversionPct })}</span>
                      <span className="text-danger">{t('pipeline:analytics.drop', { pct: r.dropOffPct })}</span>
                    </span>
                  ) : <span className="mt-1 text-meta text-muted-foreground">{t('pipeline:analytics.final')}</span>}
                  <span className={cn('flex items-start gap-1 text-meta tabular-nums', slow ? 'text-warning' : 'text-muted-foreground')}>
                    <Hourglass className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                    {r.avgDays !== null ? t('pipeline:analytics.avgDays', { days: r.avgDays, target }) : t('pipeline:analytics.noDays')}
                  </span>
                </button>
                {i < path.length - 1 && (
                  <ArrowRight className="absolute top-1/2 -right-3.5 size-3 -translate-y-1/2 text-subtle-foreground" aria-hidden="true" />
                )}
              </li>
            )
          })}
        </ol>
        {edges.start && (
          <button
            type="button" onClick={() => nudge(-1)} aria-label={t('pipeline:analytics.scrollBack')} data-testid="stage-analytics-prev"
            className="absolute inset-y-0 left-0 flex w-10 items-center justify-start bg-linear-to-r from-card to-transparent pb-1 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <span className="flex size-7 items-center justify-center rounded-full border bg-card shadow-card"><ChevronLeft className="size-4" aria-hidden="true" /></span>
          </button>
        )}
        {edges.end && (
          <button
            type="button" onClick={() => nudge(1)} aria-label={t('pipeline:analytics.scrollMore')} data-testid="stage-analytics-more"
            className="absolute inset-y-0 right-0 flex w-10 items-center justify-end bg-linear-to-l from-card to-transparent pb-1 text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <span className="flex size-7 items-center justify-center rounded-full border bg-card shadow-card"><ChevronRight className="size-4" aria-hidden="true" /></span>
          </button>
        )}
      </div>
    </section>
  )
}
