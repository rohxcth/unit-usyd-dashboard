import type { Metadata } from 'next'
import { DM_Sans, Space_Grotesk, JetBrains_Mono } from 'next/font/google'
import './globals.css'

const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-dm-sans' })
const spaceGrotesk = Space_Grotesk({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-space-grotesk' })
const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], weight: ['500', '700'], variable: '--font-jetbrains' })

export const metadata: Metadata = {
  title: 'UNIT USYD Portal',
  description: 'Internal exec hub for UNIT USYD',
  other: {
    viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${dmSans.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} h-full`}>
      <body className="h-full antialiased"
        style={{
          fontFamily: 'var(--font-dm-sans), system-ui, sans-serif',
          background: 'var(--bg-page)',
          color: 'var(--text)',
        }}
      >{children}</body>
    </html>
  )
}
