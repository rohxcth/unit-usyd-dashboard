'use client'
import { usePathname } from 'next/navigation'

const SECTION_LABELS: Record<string, string> = {
  '/': 'Dashboard',
  '/tasks': 'Tasks',
  '/events': 'Events',
  '/meetings': 'Meetings',
  '/calendar': 'Calendar',
  '/people': 'People',
  '/sponsors/tracker': 'Progress Tracker',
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

export function TopBanner() {
  const pathname = usePathname()
  const section = getSectionLabel(pathname)

  return (
    <div className="px-4 sm:px-6 lg:px-8 pt-5 pb-2">
      <div
        className="relative w-full px-6 sm:px-8 flex items-center rounded-2xl shadow-lg overflow-hidden"
        style={{ minHeight: 90, background: 'var(--brand-gradient)' }}
      >
        {/* Subtle sheen */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: 'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, transparent 60%)' }}
        />
        <h1
          className="text-xl sm:text-2xl font-bold text-white tracking-tight relative z-10"
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          {section}
        </h1>
      </div>
    </div>
  )
}
