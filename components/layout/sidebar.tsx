'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, CheckSquare, Calendar, Users, CalendarDays, BookOpen, LogOut, Briefcase } from 'lucide-react'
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
]

const PORTFOLIO_NAV = [
  { href: '/portfolios/marketing', label: 'Marketing', dot: 'bg-[#FF4B4A]' },
  { href: '/portfolios/sponsorship', label: 'Sponsorship', dot: 'bg-[#FFBB38]' },
  { href: '/portfolios/events', label: 'Events Team', dot: 'bg-[#1814F3]' },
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
    <aside className="fixed inset-y-0 left-0 z-40 flex w-16 flex-col items-center border-r border-[#E6EFF5] bg-white py-5 lg:w-64 lg:items-start lg:px-5">
      {/* Logo */}
      <div className="mb-8 px-1 lg:px-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/unit-logo-black.png" alt="UNIT USYD" style={{ height: 30, width: 'auto' }} className="hidden lg:block" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/unit-logo-black.png" alt="UNIT USYD" style={{ height: 20, width: 'auto' }} className="lg:hidden" />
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
                'flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm font-medium transition-all duration-150 lg:px-3',
                active
                  ? 'bg-[#E8EDFF] text-[#1814F3]'
                  : 'text-[#718EBF] hover:bg-[#F5F7FA] hover:text-[#343C6A]'
              )}
            >
              <Icon className={cn('h-5 w-5 flex-shrink-0', active ? 'text-[#1814F3]' : 'text-[#718EBF]')} />
              <span className="hidden lg:block">{label}</span>
            </Link>
          )
        })}

        {/* Portfolios section */}
        <div className="mt-3 mb-1 hidden lg:block px-3">
          <div className="flex items-center gap-1.5">
            <Briefcase className="h-3 w-3 text-slate-300" />
            <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider">Portfolios</span>
          </div>
        </div>
        <div className="lg:hidden mt-2 border-t border-[#E6EFF5]" />
        {PORTFOLIO_NAV.map(({ href, label, dot }) => {
          const active = pathname.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 rounded-xl px-2 py-2 text-sm font-medium transition-all duration-150 lg:px-3',
                active
                  ? 'bg-[#E8EDFF] text-[#1814F3]'
                  : 'text-[#718EBF] hover:bg-[#F5F7FA] hover:text-[#343C6A]'
              )}
            >
              <span className={`h-2.5 w-2.5 rounded-full flex-shrink-0 ${dot}`} />
              <span className="hidden lg:block">{label}</span>
            </Link>
          )
        })}
      </nav>

      {/* Bottom */}
      <div className="flex flex-col gap-1 w-full border-t border-[#E6EFF5] pt-4 mt-4">
        {/* Profile */}
        <div className="flex items-center gap-3 rounded-xl px-2 py-2.5 lg:px-3">
          <Avatar className="h-8 w-8 flex-shrink-0">
            <AvatarImage src={profile.avatar_url ?? undefined} />
            <AvatarFallback className="text-xs bg-[#E8EDFF] text-[#1814F3]">{getInitials(profile.full_name)}</AvatarFallback>
          </Avatar>
          <div className="hidden lg:block min-w-0 flex-1">
            <div className="text-sm font-semibold text-[#343C6A] truncate">{profile.full_name}</div>
            <div className="text-xs text-[#718EBF] truncate">{profile.email}</div>
          </div>
        </div>

        <button
          onClick={handleSignOut}
          className="flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm font-medium text-[#718EBF] hover:bg-red-50 hover:text-red-500 transition-all duration-150 lg:px-3 w-full"
        >
          <LogOut className="h-5 w-5 flex-shrink-0" />
          <span className="hidden lg:block">Sign out</span>
        </button>
      </div>
    </aside>
  )
}
