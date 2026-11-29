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
    <aside className="fixed inset-y-0 left-0 z-40 flex w-16 flex-col items-center border-r border-slate-100 bg-white py-4 lg:w-56 lg:items-start lg:px-4">
      {/* Logo */}
      <div className="mb-8 flex items-center gap-3 px-2 lg:px-0">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#004D6F] to-[#0073A6] shadow-sm flex-shrink-0">
          <span className="text-white font-black text-xs tracking-tight">U</span>
        </div>
        <div className="hidden lg:block">
          <div className="text-sm font-bold text-[#0d1f2a] leading-tight">UNIT USYD</div>
          <div className="text-xs text-[#4f6b7b]">Exec Portal</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex flex-col gap-1 w-full flex-1">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm font-medium transition-all lg:px-3',
                active
                  ? 'bg-[#004D6F] text-white shadow-sm'
                  : 'text-[#4f6b7b] hover:bg-slate-50 hover:text-[#0d1f2a]'
              )}
            >
              <Icon className="h-5 w-5 flex-shrink-0" />
              <span className="hidden lg:block">{label}</span>
            </Link>
          )
        })}
      </nav>

      {/* Bottom */}
      <div className="flex flex-col gap-1 w-full border-t border-slate-100 pt-4 mt-4">
        <Link
          href="/settings"
          className={cn(
            'flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm font-medium transition-all lg:px-3',
            pathname === '/settings'
              ? 'bg-[#004D6F] text-white'
              : 'text-[#4f6b7b] hover:bg-slate-50 hover:text-[#0d1f2a]'
          )}
        >
          <Settings className="h-5 w-5 flex-shrink-0" />
          <span className="hidden lg:block">Settings</span>
        </Link>

        {/* Profile */}
        <div className="flex items-center gap-3 rounded-xl px-2 py-2.5 lg:px-3">
          <Avatar className="h-7 w-7 flex-shrink-0">
            <AvatarImage src={profile.avatar_url ?? undefined} />
            <AvatarFallback className="text-xs">{getInitials(profile.full_name)}</AvatarFallback>
          </Avatar>
          <div className="hidden lg:block min-w-0 flex-1">
            <div className="text-xs font-semibold text-[#0d1f2a] truncate">{profile.full_name}</div>
            <div className="text-xs text-[#4f6b7b] truncate">{profile.email}</div>
          </div>
        </div>

        <button
          onClick={handleSignOut}
          className="flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm font-medium text-[#4f6b7b] hover:bg-red-50 hover:text-red-600 transition-all lg:px-3 w-full"
        >
          <LogOut className="h-5 w-5 flex-shrink-0" />
          <span className="hidden lg:block">Sign out</span>
        </button>
      </div>
    </aside>
  )
}
