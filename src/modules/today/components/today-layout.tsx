/**
 * The building blocks of the Today pages (owner's design, all three roles): the deep teal greeting hero with its
 * actions and headline tiles (manager, admin), the plain greeting with white KPI cards (executive), the deep teal side panel beside it, the full-width AI command card, a segmented progress
 * bar, a lime "do it" button, and the small summary cards of the bottom row. Each role's view fills them with its own
 * data; nothing here knows about a role.
 */
import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { ArrowRight, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { DemoAIBadge } from '@/components/ai/demo-ai-badge'
import { cn } from '@/lib/utils'

export type HeroTile = { key: string; label: ReactNode; value: ReactNode; tone?: 'danger' | 'accent'; onClick?: () => void; testId?: string }

/** The greeting hero: date and role, the greeting, the AI brief, two actions, then headline tiles (or any footer). */
export function TodayHeroCard({ now, role, greeting, brief, actions, tiles, footer, className }: {
  now: Date
  role: string
  greeting: string
  /** The AI sentences (already translated). */
  brief: ReactNode
  actions?: ReactNode
  tiles?: HeroTile[]
  footer?: ReactNode
  className?: string
}) {
  const { i18n } = useTranslation()
  const date = new Intl.DateTimeFormat(i18n.language === 'ta' ? 'ta-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(now)
  return (
    <section data-testid="today-hero" aria-labelledby="today-greeting" className={cn('flex min-w-0 flex-col gap-4 rounded-2xl bg-hero p-5 text-hero-foreground shadow-card md:p-6', className)}>
      <p className="flex flex-wrap items-center gap-2 text-meta font-semibold tracking-[0.04em] uppercase [:lang(ta)_&]:normal-case [:lang(ta)_&]:tracking-normal">
        <span className="text-hero-accent">{date}</span>
        <span className="rounded-full bg-hero-raised px-2 py-0.5 text-micro tracking-normal normal-case">{role}</span>
      </p>
      <div className="min-w-0">
        <h1 id="today-greeting" className="text-[1.75rem] leading-tight font-[650] tracking-[-0.025em] md:text-[2.125rem] [:lang(ta)_&]:tracking-normal">{greeting}</h1>
        <div className="mt-2 max-w-3xl text-sm leading-relaxed text-hero-foreground/90" data-testid="today-brief">
          {brief}
          <DemoAIBadge mode="simulated" className="ml-2 align-middle" />
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      {tiles && tiles.length > 0 && (
        <ul className="mt-auto grid grid-cols-2 gap-2 sm:grid-cols-4">
          {tiles.map((s) => {
            const body = (
              <>
                <span className={cn('block text-2xl leading-none font-[650] tabular-nums', s.tone === 'danger' ? 'text-[oklch(0.82_0.12_25)]' : s.tone === 'accent' ? 'text-hero-accent' : '')}>{s.value}</span>
                <span className="mt-1.5 line-clamp-2 block text-meta leading-snug font-medium text-hero-muted">{s.label}</span>
              </>
            )
            const cls = 'block w-full rounded-xl border border-hero-foreground/15 bg-hero-raised/60 px-3 py-2.5 text-left'
            return (
              <li key={s.key} data-testid={s.testId} className="min-w-0">
                {s.onClick
                  ? <button type="button" onClick={s.onClick} className={cn(cls, 'transition-colors duration-(--dur-fast) hover:bg-hero-raised focus-visible:ring-2 focus-visible:ring-hero-accent focus-visible:outline-none')}>{body}</button>
                  : <div className={cls}>{body}</div>}
              </li>
            )
          })}
        </ul>
      )}
      {footer}
    </section>
  )
}

/**
 * The executive greeting (sale-exective.html): no card, straight on the page — the date, the greeting, the AI brief and
 * two actions on the left; the KPI cards (children) on the right, bottom-aligned from lg.
 */
export function TodayGreeting({ now, greeting, brief, actions, children }: { now: Date; greeting: string; brief: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  const { i18n } = useTranslation()
  const date = new Intl.DateTimeFormat(i18n.language === 'ta' ? 'ta-IN' : 'en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(now)
  return (
    <section data-testid="today-hero" aria-labelledby="today-greeting" className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
      <div className="flex max-w-2xl min-w-0 flex-col gap-1">
        <p className="text-meta font-medium text-muted-foreground">{date}</p>
        <h1 id="today-greeting" className="text-[1.75rem] leading-tight font-[650] tracking-[-0.025em] text-balance text-foreground md:text-[2.25rem] [:lang(ta)_&]:tracking-normal">{greeting}</h1>
        <div className="text-sm leading-relaxed text-pretty text-muted-foreground [&_strong]:text-foreground" data-testid="today-brief">
          {brief}
          <DemoAIBadge mode="simulated" className="ml-2 align-middle" />
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 pt-2">{actions}</div>}
      </div>
      {children}
    </section>
  )
}

/** A white KPI card for the greeting row: the number with a coloured icon beside it, the label below. */
export function KpiCard({ label, value, icon: Icon, iconClass, valueClass, onClick, testId }: {
  label: ReactNode; value: ReactNode; icon: LucideIcon; iconClass: string; valueClass?: string; onClick?: () => void; testId?: string
}) {
  const body = (
    <>
      <span className="flex items-center justify-between gap-2">
        <span className={cn('text-xl leading-7 font-semibold tabular-nums', valueClass)}>{value}</span>
        <Icon className={cn('size-4 shrink-0', iconClass)} aria-hidden="true" />
      </span>
      <span className="line-clamp-2 text-meta font-medium text-muted-foreground">{label}</span>
    </>
  )
  const cls = 'flex h-full min-w-[7.5rem] flex-col gap-1 rounded-xl border bg-card p-4 text-left shadow-xs'
  return (
    <li data-testid={testId} className="min-w-0">
      {onClick
        ? <button type="button" onClick={onClick} className={cn(cls, 'w-full transition-colors duration-(--dur-fast) hover:border-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none')}>{body}</button>
        : <div className={cls}>{body}</div>}
    </li>
  )
}

/** A hero action: the lime "do it" button or the outlined one beside it. */
export function HeroButton({ children, icon: Icon, onClick, to, accent, testId }: { children: ReactNode; icon: LucideIcon; onClick?: () => void; to?: string; accent?: boolean; testId?: string }) {
  const cls = cn(
    'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-ui font-semibold transition-colors duration-(--dur-fast) focus-visible:ring-2 focus-visible:ring-hero-accent focus-visible:ring-offset-2 focus-visible:ring-offset-hero focus-visible:outline-none',
    accent ? 'bg-hero-accent text-hero-accent-foreground hover:bg-hero-accent/90' : 'border border-hero-foreground/25 bg-hero-raised/60 text-hero-foreground hover:bg-hero-raised',
  )
  const body = <><Icon className="size-4" aria-hidden="true" />{children}</>
  return to ? <Link to={to} className={cls} data-testid={testId}>{body}</Link> : <button type="button" onClick={onClick} className={cls} data-testid={testId}>{body}</button>
}

/** The deep teal panel beside the hero ("Your day", "Team follow-ups today"). */
export function TodaySidePanel({ eyebrow, badge, children, className, testId }: { eyebrow: ReactNode; badge?: ReactNode; children: ReactNode; className?: string; testId?: string }) {
  return (
    <section data-testid={testId} className={cn('flex min-w-0 flex-col gap-4 rounded-2xl bg-hero p-5 text-hero-foreground shadow-card md:p-6', className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-meta font-semibold tracking-[0.04em] text-hero-muted uppercase [:lang(ta)_&]:normal-case [:lang(ta)_&]:tracking-normal">{eyebrow}</p>
        {badge}
      </div>
      {children}
    </section>
  )
}

/** A small dark pill for the side panel corner ("5 overdue"). */
export const HeroPill = ({ children }: { children: ReactNode }) => (
  <span className="rounded-full bg-hero-raised px-2.5 py-0.5 text-meta font-semibold text-hero-foreground tabular-nums">{children}</span>
)

/** Done-out-of-total as segments (one per item up to `max`, else one continuous bar). */
export function SegmentBar({ done, total, max = 12, className, label }: { done: number; total: number; max?: number; className?: string; label: string }) {
  const n = Math.max(total, 1)
  if (total <= max) {
    return (
      <span role="img" aria-label={label} className={cn('flex gap-1.5', className)}>
        {Array.from({ length: n }, (_, i) => <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < done ? 'bg-hero-accent' : 'bg-hero-foreground/20')} />)}
      </span>
    )
  }
  return (
    <span role="img" aria-label={label} className={cn('block h-1.5 overflow-hidden rounded-full bg-hero-foreground/20', className)}>
      <span className="block h-full rounded-full bg-hero-accent" style={{ width: `${Math.min(100, (done / n) * 100)}%` }} />
    </span>
  )
}

/** The full-width AI command card: icon, title, one line of help, the Demo AI badge, then the command box. */
export function TodayCommandCard({ title, body, children, footer, className }: { title: string; body: string; children: ReactNode; footer?: ReactNode; className?: string }) {
  return (
    <section aria-label={title} className={cn('flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-5 shadow-card md:p-6', className)}>
      <header className="flex items-start gap-3">
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"><Sparkles className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="text-meta text-muted-foreground">{body}</p>
        </div>
        <DemoAIBadge mode="simulated" className="shrink-0" />
      </header>
      {children}
      {footer}
    </section>
  )
}

/** A bottom-row summary card: small uppercase eyebrow, a link at the right, then its content. */
export function SummaryCard({ eyebrow, link, action, children, className, testId }: { eyebrow: ReactNode; link?: { to: string; label: string }; action?: ReactNode; children: ReactNode; className?: string; testId?: string }) {
  return (
    <section data-testid={testId} className={cn('flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-5 shadow-card', className)}>
      <header className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 truncate text-meta font-semibold tracking-[0.04em] text-muted-foreground uppercase [:lang(ta)_&]:normal-case [:lang(ta)_&]:tracking-normal">{eyebrow}</h2>
        {link && <Link to={link.to} className="inline-flex shrink-0 items-center gap-1 text-meta font-medium text-primary hover:underline">{link.label}<ArrowRight className="size-3.5" aria-hidden="true" /></Link>}
        {action}
      </header>
      {children}
    </section>
  )
}

/** A labelled horizontal bar row (pipeline by stage, funnel, sources): label · bar · value. */
export function BarRow({ label, value, max, barClass, right }: { label: ReactNode; value: number; max: number; barClass: string; right?: ReactNode }) {
  return (
    <li className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
      <span className="truncate">{label}</span>
      <span className="h-1.5 overflow-hidden rounded-full bg-muted"><span className={cn('block h-full rounded-full', barClass)} style={{ width: `${max ? Math.max(value ? 4 : 0, (value / max) * 100) : 0}%` }} /></span>
      <span className="min-w-6 text-right text-meta tabular-nums text-muted-foreground">{right ?? value}</span>
    </li>
  )
}
