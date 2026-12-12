'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, CheckSquare, Calendar, Users, CalendarDays, BookOpen, LogOut, Briefcase, Building2 } from 'lucide-react'
import { cn, getInitials } from '@/lib/utils'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import type { Profile } from '@/types'

const NAV = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/tasks', label: 'Tasks', icon: CheckSquare },
  { href: '/events', label: 'Events', icon: BookOpen },
  { href: '/meetings', label: 'Meetings', icon: CalendarDays },
  { href: '/calendar', label: 'Calendar', icon: Calendar },
  { href: '/people', label: 'People', icon: Users },
  { href: '/sponsors', label: 'Sponsors', icon: Building2 },
]

const BOTTOM_NAV = [
  { href: '/', label: 'Home', icon: LayoutDashboard },
  { href: '/tasks', label: 'Tasks', icon: CheckSquare },
  { href: '/events', label: 'Events', icon: BookOpen },
  { href: '/calendar', label: 'Calendar', icon: Calendar },
  { href: '/people', label: 'People', icon: Users },
]

const PORTFOLIO_NAV = [
  { href: '/portfolios/marketing', label: 'Marketing', dot: 'bg-[#FF4B4A]' },
  { href: '/portfolios/sponsorship', label: 'Sponsorship', dot: 'bg-[#FFBB38]' },
  { href: '/portfolios/events', label: 'Events Team', dot: 'bg-[#0070A2]' },
  { href: '/portfolios/publications', label: 'Publications', dot: 'bg-[#16DBAA]' },
]

export function Sidebar({ profile }: { profile: Profile }) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <>
      {/* Desktop sidebar — hidden on mobile */}
      <aside
        className="hidden lg:flex fixed inset-y-0 left-0 z-40 w-64 flex-col items-start py-5 px-5"
        style={{ background: 'var(--brand-gradient)' }}
      >
        {/* Logo */}
        <div className="mb-6 overflow-hidden" style={{ width: '100%' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/unit-logo-color.png" alt="UNIT USYD" style={{ height: 260, width: 'auto', mixBlendMode: 'screen', marginLeft: '-68px', display: 'block' }} />
        </div>

        {/* Nav */}
        <nav className="flex flex-col gap-0.5 w-full flex-1 overflow-y-auto">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150',
                  active
                    ? 'text-white'
                    : 'text-white/70 hover:text-white'
                )}
                style={active ? { background: 'rgba(255,255,255,0.18)' } : undefined}
                onMouseEnter={e => { if (!active) (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.09)' }}
                onMouseLeave={e => { if (!active) (e.currentTarget as HTMLElement).style.background = '' }}
              >
                <Icon className={cn('h-5 w-5 flex-shrink-0', active ? 'text-white' : 'text-white/70')} />
                {label}
              </Link>
            )
          })}

          <div className="mt-3 mb-1 px-3">
            <div className="flex items-center gap-1.5">
              <Briefcase className="h-3 w-3 text-white/40" />
              <span className="text-xs font-semibold text-white/40 uppercase tracking-wider">Portfolios</span>
            </div>
          </div>
          {PORTFOLIO_NAV.map(({ href, label, dot }) => {
            const active = pathname.startsWith(href)
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150',
                  active ? 'text-white' : 'text-white/70 hover:text-white'
                )}
                style={active ? { background: 'rgba(255,255,255,0.18)' } : undefined}
                onMouseEnter={e => { if (!active) (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.09)' }}
                onMouseLeave={e => { if (!active) (e.currentTarget as HTMLElement).style.background = '' }}
              >
                <span className={`h-2.5 w-2.5 rounded-full flex-shrink-0 ${dot}`} />
                {label}
              </Link>
            )
          })}
        </nav>

        {/* Bottom */}
        <div className="flex flex-col gap-1 w-full pt-4 mt-4" style={{ borderTop: '1px solid rgba(255,255,255,0.15)' }}>
          <div className="flex items-center gap-3 rounded-xl px-3 py-2.5">
            <Avatar className="h-8 w-8 flex-shrink-0">
              <AvatarImage src={profile.avatar_url ?? undefined} />
              <AvatarFallback className="text-xs text-white" style={{ background: 'rgba(255,255,255,0.2)' }}>{getInitials(profile.full_name)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-white truncate">{profile.full_name}</div>
              <div className="text-xs text-white/60 truncate">{profile.email}</div>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/70 hover:text-white transition-all duration-150 w-full"
            onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,80,80,0.18)' }}
            onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = '' }}
          >
            <LogOut className="h-5 w-5 flex-shrink-0" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile bottom nav — hidden on desktop */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-[#E6EFF5]" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div className="flex items-center justify-around px-1 pt-1 pb-2">
          {BOTTOM_NAV.map(({ href, label, icon: Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-colors min-w-[56px]',
                  active ? 'text-[#0070A2]' : 'text-[#718EBF]'
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-medium">{label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}
