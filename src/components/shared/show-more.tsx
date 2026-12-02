/**
 * Progressive reveal for long lists (timelines, histories): show the first `step` items and a "Show N more" button,
 * so one long list does not stretch its column far past the cards beside it, and no box needs its own scrollbar.
 */
import { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function useShowMore<T>(items: T[], step = 8) {
  const [count, setCount] = useState(step)
  return {
    shown: items.slice(0, count),
    rest: Math.max(0, items.length - count),
    more: () => setCount((c) => c + step),
    less: count > step ? () => setCount(step) : undefined,
  }
}

export function ShowMoreButton({ rest, onMore, onLess, className }: { rest: number; onMore: () => void; onLess?: () => void; className?: string }) {
  const { t } = useTranslation('common')
  if (!rest && !onLess) return null
  return (
    <div className={cn('flex justify-center pt-2', className)}>
      {rest > 0 ? (
        <Button variant="ghost" size="sm" onClick={onMore} data-testid="show-more"><ChevronDown />{t('actions.showMore', { count: rest })}</Button>
      ) : (
        <Button variant="ghost" size="sm" onClick={onLess} data-testid="show-less"><ChevronUp />{t('actions.showLess')}</Button>
      )}
    </div>
  )
}
