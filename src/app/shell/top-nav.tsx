/** Horizontal top navigation bar for Executive and Manager roles (`UI-05`: Admin uses Sidebar). */
import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NavLink, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useCurrentUser } from '@/hooks/use-current-user'
import { cn } from '@/lib/utils'
import type { NavCounts } from '@/services/queries/lookups'
import { badgeIsAlarm, badgeValue, topNavFor } from '../nav'

export function TopNav({ counts }: { counts: NavCounts }) {
  const { t } = useTranslation('shell')
  const { pathname } = useLocation()
  const user = useCurrentUser()
  const { primary, overflow } = topNavFor(user)
  const overflowActive = overflow.some((i) => pathname === i.to || pathname.startsWith(`${i.to}/`))

  return (
    <nav
      data-testid="topnav"
      aria-label={t('sidebar.mainNav')}
      className="hidden h-11 items-center gap-1 border-t border-border/70 px-6 md:flex lg:px-8"
    >
      <div className="mx-auto flex w-full max-w-[1600px] items-center gap-1 overflow-x-auto">
        {primary.map((item) => {
          const value = badgeValue(counts, item.badge)
          const alarm = badgeIsAlarm(item.badge)
          return (
            <NavLink
              key={item.key}
              to={item.to}
              data-testid={`nav-${item.key}`}
              className={({ isActive }) =>
                cn(
                  'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium transition-colors duration-(--dur-fast)',
                  'hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                  isActive ? 'bg-primary-soft text-primary' : 'text-muted-foreground hover:text-foreground',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <item.icon className={cn('size-4 shrink-0', isActive ? 'text-primary' : 'text-muted-foreground')} strokeWidth={1.75} aria-hidden="true" />
                  <span>{t(item.labelKey)}</span>
                  {value > 0 && (
                    <span className={cn('inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-micro font-semibold tabular-nums', alarm ? 'bg-danger-soft text-danger' : 'bg-primary-soft text-primary')}>
                      {value}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          )
        })}

        {overflow.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                data-testid="topnav-more"
                className={cn(
                  'h-8 shrink-0 gap-1 px-2.5 text-sm font-medium',
                  overflowActive ? 'bg-primary-soft text-primary hover:bg-primary-soft hover:text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span>{t('nav.more')}</span>
                <ChevronDown className="size-3.5" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-52">
              {overflow.map((item) => (
                <DropdownMenuItem key={item.key} asChild>
                  <NavLink
                    to={item.to}
                    data-testid={`nav-${item.key}`}
                    className={({ isActive }) => cn('flex w-full items-center gap-2', isActive && 'font-semibold text-primary')}
                  >
                    <item.icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span className="flex-1">{t(item.labelKey)}</span>
                  </NavLink>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </nav>
  )
}
