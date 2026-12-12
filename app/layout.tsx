import type { Metadata } from 'next'
import { Outfit, Bricolage_Grotesque, JetBrains_Mono } from 'next/font/google'
import './globals.css'

const outfit = Outfit({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-outfit' })
const bricolage = Bricolage_Grotesque({ subsets: ['latin'], weight: ['500', '600', '700', '800'], variable: '--font-bricolage' })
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
    <html lang="en" className={`${outfit.variable} ${bricolage.variable} ${jetbrainsMono.variable} h-full`}>
      <body className="h-full antialiased"
        style={{
          fontFamily: 'var(--font-outfit), system-ui, sans-serif',
          background: 'var(--bg-page)',
          color: 'var(--text)',
        }}
      >{children}</body>
    </html>
  )
}
