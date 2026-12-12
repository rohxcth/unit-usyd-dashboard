'use client'
import { usePathname } from 'next/navigation'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { getInitials } from '@/lib/utils'
import { QuickActions } from './quick-actions'
import type { Profile } from '@/types'

const SECTION_LABELS: Record<string, string> = {
  '/': 'Dashboard',
  '/tasks': 'Tasks',
  '/events': 'Events',
  '/meetings': 'Meetings',
  '/calendar': 'Calendar',
  '/people': 'People',
  '/sponsors': 'Sponsors',
  '/portfolios/marketing': 'Marketing',
  '/portfolios/sponsorship': 'Sponsorship',
  '/portfolios/events': 'Events Team',
  '/portfolios/publications': 'Publications',
  '/settings': 'Settings',
}

function getSectionLabel(pathname: string): string {
  if (SECTION_LABELS[pathname]) return SECTION_LABELS[pathname]
  for (const [key, label] of Object.entries(SECTION_LABELS)) {
    if (key !== '/' && pathname.startsWith(key)) return label
  }
  return 'UNIT USYD'
}

export function TopBanner({ profile }: { profile: Profile }) {
  const pathname = usePathname()
  const section = getSectionLabel(pathname)

  return (
    <div
      className="w-full px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between border-b border-[#E2EBF4] bg-[#F1F4F8]"
      style={{ minHeight: 64 }}
    >
      {/* Section title */}
      <h1
        className="text-xl sm:text-2xl font-bold text-[#1A2B3C] tracking-tight"
        style={{ fontFamily: 'var(--font-heading)' }}
      >
        {section}
      </h1>

      {/* Quick actions + user info */}
      <div className="flex items-center gap-3">
        <QuickActions profile={profile} />
        <div className="hidden sm:block text-right">
          <p className="text-sm font-semibold text-[#1A2B3C] leading-tight">{profile.full_name}</p>
          <p className="text-xs text-[#94A3B8] leading-tight">{profile.email}</p>
        </div>
        <Avatar className="h-9 w-9 ring-2 ring-[#E2EBF4]">
          <AvatarImage src={profile.avatar_url ?? undefined} />
          <AvatarFallback className="text-sm font-semibold text-[#0070A2] bg-[#E8F4FB]">
            {getInitials(profile.full_name)}
          </AvatarFallback>
        </Avatar>
      </div>
    </div>
  )
}
