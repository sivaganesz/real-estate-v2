/**
 * The four summary cards at the top of the Leads page: a tinted label with its icon, the number, one line of context
 * and a soft tinted corner. Each card filters the list when clicked (the same actions as before). The first card
 * also splits all visible leads into open · converted · lost.
 */
import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { TONE, type Tone } from '@/lib/tones'
import { cn } from '@/lib/utils'

export function LeadsKpi({ label, icon: Icon, tone, value, suffix, caption, onClick, children, testId }: {
  label: string
  icon: LucideIcon
  tone: Tone
  value: number
  /** Small text after the number ("of 12 total"). */
  suffix?: string
  caption: ReactNode
  onClick?: () => void
  /** Extra content between the number and the caption (the split bar). */
  children?: ReactNode
  testId?: string
}) {
  const c = TONE[tone]
  return (
    <button
      type="button" onClick={onClick} data-testid={testId}
      className="group relative flex min-w-0 flex-col items-start gap-1.5 overflow-hidden rounded-lg border bg-card p-4 text-left shadow-card transition-[box-shadow,transform] duration-(--dur-fast) hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none md:p-5"
    >
      <span aria-hidden="true" className={cn('pointer-events-none absolute -top-8 -right-8 size-20 rounded-full opacity-70 md:size-24 dark:opacity-40', c.soft)} />
      <span className={cn('relative flex items-start gap-1.5 text-sm leading-snug font-medium', c.text)}>
        <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0">{label}</span>
      </span>
      <span className="relative flex items-baseline gap-1.5">
        <span className="text-2xl font-semibold tabular-nums md:text-3xl">{value}</span>
        {suffix && <span className="text-meta text-muted-foreground">{suffix}</span>}
      </span>
      {children}
      <span className="relative text-meta text-muted-foreground">{caption}</span>
    </button>
  )
}

/** Open · converted · lost as one bar (proportional; an empty grey track when there are no leads). */
export function SplitBar({ parts, label }: { parts: { value: number; className: string }[]; label: string }) {
  const total = parts.reduce((n, p) => n + p.value, 0)
  return (
    <span role="img" aria-label={label} className="relative flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full bg-muted">
      {total > 0 && parts.filter((p) => p.value > 0).map((p, i) => (
        <span key={i} className={cn('h-full first:rounded-l-full last:rounded-r-full', p.className)} style={{ width: `${(p.value / total) * 100}%` }} />
      ))}
    </span>
  )
}
