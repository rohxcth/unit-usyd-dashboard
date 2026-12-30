'use client'
import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, CheckSquare, Calendar, Users, CalendarDays, BookOpen, LogOut, Briefcase, Building2, Settings, Menu, Wallet } from 'lucide-react'
import { cn, getInitials } from '@/lib/utils'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { UNIT, canSeeSponsors, isCorePerson, isPresident, visibleUnits, type Person } from '@/lib/org'
import { canSeeFinances } from '@/lib/finance'
import type { Profile } from '@/types'

const NAV = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/tasks', label: 'Tasks', icon: CheckSquare },
  { href: '/events', label: 'Events', icon: BookOpen },
  { href: '/meetings', label: 'Meetings', icon: CalendarDays },
  { href: '/calendar', label: 'Calendar', icon: Calendar },
  { href: '/people', label: 'People', icon: Users },
  { href: '/sponsors', label: 'Sponsors', icon: Building2 },
  { href: '/finances', label: 'Finances', icon: Wallet },
]

const BOTTOM_NAV = [
  { href: '/', label: 'Home', icon: LayoutDashboard },
  { href: '/tasks', label: 'Tasks', icon: CheckSquare },
  { href: '/meetings', label: 'Meetings', icon: CalendarDays },
  { href: '/calendar', label: 'Calendar', icon: Calendar },
]


export function Sidebar({ profile }: { profile: Profile }) {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()
  const me = profile as Person
  const [more, setMore] = useState(false)
  const nav = NAV.filter((n) => (n.href !== '/sponsors' || canSeeSponsors(me)) && (n.href !== '/finances' || canSeeFinances(me)))
  const portfolios = [
    ...(isPresident(me) ? [{ href: '/portfolios', label: 'All portfolios', color: '#FFFFFF' }] : []),
    ...visibleUnits(me).map((u) => ({ href: `/portfolios/${u}`, label: UNIT[u].name, color: UNIT[u].color })),
    ...(isCorePerson(me) ? [{ href: '/portfolios/core', label: 'Core exec', color: '#C3E6F5' }] : []),
  ]

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <>
      {/* Desktop sidebar — hidden on mobile */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 z-40 w-64 flex-col items-start bg-navy py-5 px-5">
        {/* Logo */}
        <div className="mb-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/unit-logo-white.png" alt="UNIT USYD" style={{ height: 36, width: 'auto', display: 'block' }} />
        </div>

        {/* Nav */}
        <nav className="flex flex-col gap-0.5 w-full flex-1 overflow-y-auto">
          {nav.map(({ href, label, icon: Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150',
                  active
                    ? 'bg-brand text-white shadow-sm'
                    : 'text-white/90 hover:bg-white/15 hover:text-white'
                )}
              >
                <Icon className={cn('h-5 w-5 flex-shrink-0', active ? 'text-white' : 'text-white/80')} />
                {label}
              </Link>
            )
          })}

          {portfolios.length > 0 && <div className="mt-3 mb-1 px-3">
            <div className="flex items-center gap-1.5">
              <Briefcase className="h-3 w-3 text-white/80" />
              <span className="text-xs font-semibold text-white/80 uppercase tracking-wider">Portfolios</span>
            </div>
          </div>}
          {portfolios.map(({ href, label, color }) => {
            const active = href === '/portfolios' ? pathname === href : pathname.startsWith(href)
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150',
                  active ? 'bg-brand text-white shadow-sm' : 'text-white/90 hover:bg-white/15 hover:text-white'
                )}
              >
                <span className="h-2.5 w-2.5 rounded-full flex-shrink-0 ring-1 ring-white/60" style={{ background: color }} />
                {label}
              </Link>
            )
          })}
        </nav>

        {/* Bottom */}
        <div className="flex flex-col gap-1 w-full pt-4 mt-4 border-t border-white/20">
          <div className="flex items-center gap-3 rounded-xl px-3 py-2.5">
            <Avatar className="h-8 w-8 flex-shrink-0">
              <AvatarImage src={profile.avatar_url ?? undefined} />
              <AvatarFallback className="text-xs bg-white/20 text-white">{getInitials(profile.full_name)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-white truncate">{profile.full_name}</div>
              <div className="text-xs text-white/80 truncate">{profile.email}</div>
            </div>
          </div>
          <Link href="/settings" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/90 hover:bg-white/15 hover:text-white transition-all duration-150">
            <Settings className="h-5 w-5 flex-shrink-0 text-white/90" />
            Settings
          </Link>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-white/90 hover:bg-white/15 hover:text-white transition-all duration-150 w-full"
          >
            <LogOut className="h-5 w-5 flex-shrink-0 text-white/90" />
            Sign out
          </button>
        </div>
      </aside>

      {more && (
        <div className="lg:hidden fixed inset-0 z-30 bg-black/30" onClick={() => setMore(false)}>
          <nav aria-label="More" onClick={(e) => e.stopPropagation()} className="absolute inset-x-0 bottom-0 max-h-[75vh] overflow-y-auto rounded-t-2xl bg-white p-4 pb-24">
            {[
              ...nav.filter((n) => !BOTTOM_NAV.some((b) => b.href === n.href)).map(({ href, label }) => ({ href, label })),
              ...portfolios.map(({ href, label }) => ({ href, label: href === '/portfolios' ? label : `${label} portfolio` })),
              { href: '/settings', label: 'Settings' },
            ].map(({ href, label }) => (
              <Link key={href} href={href} onClick={() => setMore(false)} className="block rounded-xl px-3 py-2.5 text-sm font-medium text-ink hover:bg-page">{label}</Link>
            ))}
            <button type="button" onClick={handleSignOut} className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium text-muted hover:bg-page">Sign out</button>
          </nav>
        </div>
      )}

      {/* Mobile bottom nav — hidden on desktop */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
        <div className="flex items-center justify-around px-1 pt-1 pb-2">
          {BOTTOM_NAV.map(({ href, label, icon: Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-colors min-w-[56px]',
                  active ? 'bg-tint text-navy' : 'text-muted'
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-medium">{label}</span>
              </Link>
            )
          })}
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)}
            className={cn('flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl min-w-[56px]', more ? 'text-link' : 'text-muted')}>
            <Menu className="h-5 w-5" />
            <span className="text-[10px] font-medium">More</span>
          </button>
        </div>
      </nav>
    </>
  )
}
