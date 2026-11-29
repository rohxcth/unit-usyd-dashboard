'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, CheckSquare, Calendar, Users, Settings, CalendarDays, BookOpen, Bell, LogOut } from 'lucide-react'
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
      <nav className="flex flex-col gap-0.5 w-full flex-1">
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
