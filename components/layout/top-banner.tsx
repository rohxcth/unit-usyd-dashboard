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
    <div
      className="w-full px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between"
      style={{ minHeight: 100, background: 'var(--brand-gradient)' }}
    >
      {/* Section title */}
      <h1
        className="text-xl sm:text-2xl font-bold text-white tracking-tight"
        style={{ fontFamily: 'var(--font-heading)' }}
      >
        {section}
      </h1>

    </div>
  )
}
