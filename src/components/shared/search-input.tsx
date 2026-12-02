/**
 * A controlled search box with a clear button (ported from the rebuild's FilterBar search). `onAi` adds the AI sparkle
 * at the right end, for searches the AI reads (it opens the assistant); the clear button then sits just before it.
 */
import { Search, Sparkles, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export function SearchInput({ value, onChange, label, placeholder, className, size = 'default', autoFocus, onAi, aiLabel }: {
  value: string
  onChange: (v: string) => void
  /** Accessible name. */
  label: string
  placeholder?: string
  className?: string
  size?: 'default' | 'lg'
  autoFocus?: boolean
  /** Show the AI sparkle button; called when it is clicked. */
  onAi?: () => void
  /** Accessible name of the sparkle button. */
  aiLabel?: string
}) {
  const { t } = useTranslation('common')
  return (
    <div role="search" className={cn('relative min-w-0', className)}>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} autoFocus={autoFocus}
        className={cn('bg-card pl-9 [&::-webkit-search-cancel-button]:hidden', onAi ? (value ? 'pr-[4.5rem]' : 'pr-11') : 'pr-9', size === 'lg' && 'h-11 rounded-xl text-base md:text-sm')}
      />
      {value && (
        <button
          type="button" onClick={() => onChange('')} aria-label={t('actions.clear')}
          className={cn('absolute top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground', onAi ? 'right-10' : 'right-2')}
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      )}
      {onAi && (
        <button
          type="button" onClick={onAi} aria-label={aiLabel} title={aiLabel} data-testid="search-ai"
          className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-ai transition-colors hover:bg-ai-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <Sparkles className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
