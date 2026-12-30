import type { Metadata } from 'next'
import { Inter, JetBrains_Mono } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-inter' })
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
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} h-full`}>
      <body className="h-full antialiased"
        style={{
          fontFamily: 'var(--font-inter), system-ui, sans-serif',
          background: 'var(--color-page)',
          color: 'var(--color-ink)',
        }}
      >{children}</body>
    </html>
  )
}
