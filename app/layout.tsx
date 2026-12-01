import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })

export const metadata: Metadata = {
  title: 'UNIT USYD Portal',
  description: 'Internal exec hub for UNIT USYD',
  other: {
    viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} h-full`}>
      <body className="h-full bg-[#F5F7FA] text-[#343C6A] antialiased">{children}</body>
    </html>
  )
}
