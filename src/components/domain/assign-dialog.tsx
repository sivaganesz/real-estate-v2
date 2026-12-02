/**
 * Assign leads (master prompt §10, used everywhere). A compact list of the people the user may assign to — searchable by
 * name — each with open leads (a hot / warm / cold workload bar), conversion, pending follow-ups, today's appointments,
 * overdue work and availability. "Recommended (auto)" runs the same engine as auto-assignment and explains its pick
 * (with a per-lead preview for several leads). A manager is also listed (first, marked "You") to take a lead themselves.
 * People on leave stay visible and can be picked: choosing one shows a clear warning and the button says "anyway", so
 * the choice is deliberate (the automatic pick still skips them). Works for one or many leads, takes an optional note
 * for the history, and toasts who got the lead(s) and why. Nothing changes until Assign is pressed.
 */
import { useMemo, useState } from 'react'
import { AlertTriangle, CalendarDays, ListTodo, Search, Sparkles, Target } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { getAI } from '@/ai'
import { DemoAIBadge } from '@/components/ai/demo-ai-badge'
import { EmptyTeam } from '@/components/illustrations'
import { EmptyState } from '@/components/shared/empty-state'
import { toastError, toastUndo } from '@/components/shared/undo-toast'
import { UserAvatar } from '@/components/shared/user-avatar'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'
import type { ID, User } from '@/domain/types'
import { useCurrentUser } from '@/hooks/use-current-user'
import { useWholeDb } from '@/hooks/use-db'
import { useNow } from '@/hooks/use-now'
import { usePermission } from '@/hooks/use-permission'
import { fmtDate } from '@/lib/format'
import { assigneeStatsFromDb, previewTotals, type AssigneeStats } from '@/lib/assignment'
import { availabilityTone, temperatureTone } from '@/lib/tones'
import { cn } from '@/lib/utils'
import { assignableUsers, assignLeads, previewAuto } from '@/services/assignments'

export function AssignDialog({ open, onOpenChange, leadIds, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; leadIds: ID[]; onDone?: () => void }) {
  const { t, i18n } = useTranslation(['team', 'common', 'catalogue'])
  const db = useWholeDb()
  const user = useCurrentUser()
  const { scope } = usePermission()
  const teamOnly = scope('lead.assign') === 'team'
  const now = useNow()
  const [target, setTarget] = useState<string>('auto')
  const [note, setNote] = useState('')
  const [q, setQ] = useState('')

  // start fresh every time it opens (callers may keep it mounted)
  const [wasOpen, setWasOpen] = useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    if (open) {
      setTarget('auto')
      setNote('')
      setQ('')
    }
  }

  // the whole team incl. people on leave (shown and pickable, with a warning), never deactivated users
  const people = useMemo(() => {
    const pool = new Set(assignableUsers(db, user).map((u) => u.id))
    const team = db.users
      .filter((u) => u.role === 'executive' && u.status === 'active' && (pool.has(u.id) || (u.availability === 'onLeave' && (!teamOnly || u.managerId === user.id))))
      .sort((a, b) => Number(a.availability === 'onLeave') - Number(b.availability === 'onLeave') || a.name.localeCompare(b.name))
    // a manager (team scope) may also take the lead themselves
    return teamOnly ? [user, ...team] : team
  }, [db, user, teamOnly])
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? people.filter((u) => u.name.toLowerCase().includes(s)) : people
  }, [people, q])
  const stats = useMemo(() => (open ? assigneeStatsFromDb(db, people.map((u) => u.id), now) : {}), [open, db, people, now])
  const preview = useMemo(() => (open ? previewAuto(db, leadIds, user) : []), [open, db, leadIds, user])
  const top = Math.max(1, ...Object.values(stats).map((s) => s.active))
  const nameOf = (id: ID | null) => (id ? db.users.find((u) => u.id === id)?.name : undefined) ?? t('team:assign.nobody')
  const leadName = (id: ID) => db.leads.find((l) => l.id === id)?.name ?? id
  const single = leadIds.length === 1
  const currentOwner = single ? db.leads.find((l) => l.id === leadIds[0])?.ownerId ?? null : null
  const first = preview[0]
  const mode = getAI().mode
  const picked = target === 'auto' ? undefined : people.find((u) => u.id === target)
  const onLeave = picked?.availability === 'onLeave'

  const submit = () => {
    try {
      const r = assignLeads(leadIds, target === 'auto' ? 'auto' : target, note.trim() || undefined)
      const done = r.result.filter((x) => x.to)
      if (!done.length) {
        toastUndo(t('team:assign.nothingChanged'), undefined)
      } else if (target !== 'auto') {
        toastUndo(t('team:assign.doneManual', { count: done.length, name: nameOf(target) }), r.undoToken, { description: onLeave ? t('team:assign.leaveToast') : t('team:assign.whyManual') })
      } else if (done.length === 1) {
        toastUndo(t('team:assign.doneAutoOne', { name: nameOf(done[0].to) }), r.undoToken, { description: t(`catalogue:assignmentReason.${done[0].reasonKey}`) })
      } else {
        const split = previewTotals(done).map((x) => `${nameOf(x.to)} ${x.count}`).join(' · ')
        toastUndo(t('team:assign.doneAutoMany', { count: done.length }), r.undoToken, { description: split })
      }
      onOpenChange(false)
      onDone?.()
    } catch (e) {
      toastError(e)
    }
  }

  const confirmLabel = target === 'auto'
    ? t('team:assign.confirmAuto', { count: leadIds.length })
    : target === user.id ? t('team:assign.confirmMe')
      : onLeave ? t('team:assign.confirmAnyway', { name: nameOf(target) })
        : t('team:assign.confirmTo', { name: nameOf(target) })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92svh] flex-col gap-3 sm:max-w-2xl" data-testid="assign-dialog">
        <DialogHeader className="gap-1">
          <DialogTitle>{single ? t('team:assign.titleOne', { name: leadName(leadIds[0]) }) : t('team:assign.titleMany', { count: leadIds.length })}</DialogTitle>
          <DialogDescription>{t('team:assign.body')}</DialogDescription>
        </DialogHeader>

        {people.length === 0 ? (
          <EmptyState compact illustration={EmptyTeam} title={t('team:assign.noPeopleTitle')} body={t('team:assign.noPeopleBody')} />
        ) : (
          <RadioGroup value={target} onValueChange={setTarget} className="flex min-h-0 flex-col gap-2" aria-label={t('team:assign.choose')}>
            {/* the recommendation: one compact row, its pick and reason underneath */}
            <label
              className={cn('flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors', target === 'auto' ? 'border-ai-border bg-ai-soft/40' : 'hover:bg-muted/50')}
              data-testid="assign-auto" title={t('team:assign.autoHint')}
            >
              <RadioGroupItem value="auto" aria-label={t('team:assign.auto')} className="mt-1" />
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ai-gradient text-ai-foreground"><Sparkles className="size-3.5" aria-hidden="true" /></span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2 text-sm font-medium">{t('team:assign.auto')}<DemoAIBadge mode={mode} /></span>
                {single && first && (
                  <span className="block text-meta text-muted-foreground" data-testid="assign-recommendation">
                    {first.to
                      ? <><span className="font-medium text-foreground">{t('team:assign.recommendOne', { name: nameOf(first.to) })}</span> · {t(`team:assign.reason.${first.reasonKey}`, { count: stats[first.to]?.active ?? 0 })}</>
                      : t('team:assign.recommendNone')}
                    {first.to && first.to === currentOwner && <> · {t('team:assign.alreadyOwner')}</>}
                  </span>
                )}
                {!single && preview.length > 0 && (
                  <span className="mt-1 flex flex-col gap-1 text-meta" data-testid="assign-preview">
                    <span className="font-medium text-foreground">{t('team:assign.preview')}: {previewTotals(preview).map((x) => `${nameOf(x.to)} ${x.count}`).join(' · ')}</span>
                    <ul className="flex max-h-24 flex-col gap-0.5 overflow-y-auto text-muted-foreground">
                      {preview.map((p) => (
                        <li key={p.leadId} className="flex items-center justify-between gap-2">
                          <span className="truncate">{leadName(p.leadId)} → <strong className="text-foreground">{nameOf(p.to)}</strong></span>
                          <span className="shrink-0">{t(`catalogue:assignmentReason.${p.reasonKey}`)}</span>
                        </li>
                      ))}
                    </ul>
                  </span>
                )}
              </span>
            </label>

            {/* search by name, then one compact list of people */}
            <div className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('team:assign.search')} aria-label={t('team:assign.search')}
                className="h-9 pl-9 [&::-webkit-search-cancel-button]:hidden" data-testid="assign-search"
              />
            </div>
            <ul className="min-h-0 flex-1 divide-y overflow-y-auto rounded-lg border" aria-label={t('team:assign.choose')}>
              {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">{t('team:assign.noMatch', { q: q.trim() })}</li>}
              {shown.map((u) => (
                <li key={u.id}>
                  <PersonRow user={u} stats={stats[u.id]} top={top} on={target === u.id} current={u.id === currentOwner} recommended={single && first?.to === u.id} self={u.id === user.id} />
                </li>
              ))}
            </ul>
          </RadioGroup>
        )}

        {/* picking someone on leave: say so plainly before the assignment is confirmed */}
        {picked && onLeave && (
          <div role="alert" className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning-soft px-3 py-2.5 text-sm" data-testid="assign-leave-warning">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block font-semibold text-foreground">
                {picked.leaveUntil ? t('team:assign.leaveWarnUntil', { name: picked.name, until: fmtDate(picked.leaveUntil, i18n.language) }) : t('team:assign.leaveWarn', { name: picked.name })}
              </span>
              <span className="text-muted-foreground">{t('team:assign.leaveWarnBody', { count: leadIds.length })}</span>
            </span>
          </div>
        )}

        <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('team:assign.notePlaceholder')} aria-label={t('team:assign.note')} rows={2} className="min-h-14" />
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>{t('common:actions.cancel')}</Button>
          <Button onClick={submit} disabled={!leadIds.length || !people.length} data-testid="assign-confirm" className={cn(onLeave && 'bg-warning text-warning-foreground hover:bg-warning/90')}>{confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** One person: radio, avatar, name with badges and availability; on the right their load in two short lines and a bar. */
function PersonRow({ user, stats, top, on, current, recommended, self }: { user: User; stats?: AssigneeStats; top: number; on: boolean; current: boolean; recommended: boolean; self?: boolean }) {
  const { t, i18n } = useTranslation(['team', 'common', 'catalogue'])
  const leave = user.availability === 'onLeave'
  const s = stats ?? { active: 0, hot: 0, warm: 0, cold: 0, pendingFollowUps: 0, overdue: 0, todayAppointments: 0, conversionPct: null }
  const seg = (n: number) => `${(n / top) * 100}%`
  return (
    <label
      className={cn(
        'grid cursor-pointer grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 px-3 py-2.5 transition-colors sm:grid-cols-[auto_auto_minmax(0,1fr)_13rem]',
        on ? (leave ? 'bg-warning-soft/60' : 'bg-primary-soft/50') : 'hover:bg-muted/50',
      )}
      data-testid={`assign-person-${user.id}`}
    >
      <RadioGroupItem value={user.id} aria-label={user.name} />
      <UserAvatar name={user.name} size="sm" availability={user.availability} />
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
          <span className="truncate">{user.name}</span>
          {self && <span className="rounded-full bg-primary-soft px-1.5 text-micro font-semibold text-primary">{t('team:assign.you')}</span>}
          {current && <span className="rounded-full bg-muted px-1.5 text-micro font-semibold text-muted-foreground">{t('team:assign.current')}</span>}
          {recommended && <span className="rounded-full bg-ai-soft px-1.5 text-micro font-semibold text-ai">{t('team:assign.recommended')}</span>}
        </span>
        <span className={cn('flex items-center gap-1.5 text-meta', leave ? 'font-medium text-warning' : 'text-muted-foreground')}>
          <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full', availabilityTone[user.availability].solid)} />
          <span className="truncate">{leave && user.leaveUntil ? t('team:availabilityUntil', { until: fmtDate(user.leaveUntil, i18n.language) }) : t(`common:availability.${user.availability}`)}</span>
        </span>
      </span>
      <span className="col-span-3 flex flex-col gap-1 pl-[4.25rem] sm:col-span-1 sm:pl-0">
        <span className="flex items-center justify-between gap-2 text-meta">
          <span className="font-medium tabular-nums">{t('team:assign.activeLeads', { count: s.active })}</span>
          <span className="tabular-nums text-muted-foreground">{s.conversionPct === null ? t('team:conversionNone') : t('team:conversionPct', { pct: s.conversionPct })}</span>
        </span>
        <span role="img" aria-label={t('team:workloadAria', { total: s.active, hot: s.hot, warm: s.warm, cold: s.cold })} className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <span className={temperatureTone.hot.solid} style={{ width: seg(s.hot) }} />
          <span className={temperatureTone.warm.solid} style={{ width: seg(s.warm) }} />
          <span className={temperatureTone.cold.solid} style={{ width: seg(s.cold) }} />
        </span>
        <span className="flex flex-wrap gap-x-2.5 text-meta text-muted-foreground">
          <span className="inline-flex items-center gap-1"><ListTodo className="size-3" aria-hidden="true" />{t('team:followUps', { count: s.pendingFollowUps })}</span>
          <span className="inline-flex items-center gap-1"><CalendarDays className="size-3" aria-hidden="true" />{t('team:todayAppointments', { count: s.todayAppointments })}</span>
          {s.overdue > 0 && <span className="inline-flex items-center gap-1 text-danger"><Target className="size-3" aria-hidden="true" />{t('team:overdue', { count: s.overdue })}</span>}
        </span>
      </span>
    </label>
  )
}
