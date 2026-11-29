import { createServiceClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const code = searchParams.get('code')
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  const redirectUri = `${appUrl}/api/google-calendar/callback`

  if (!code) {
    return NextResponse.redirect(`${appUrl}/calendar?error=google_auth_failed`)
  }

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    })

    const tokens = await tokenRes.json()

    if (tokens.error) {
      return NextResponse.redirect(`${appUrl}/calendar?error=token_exchange_failed`)
    }

    const supabase = await createServiceClient()

    // Store tokens (upsert single row — shared exec calendar)
    await supabase.from('google_calendar_tokens').upsert({
      id: '00000000-0000-0000-0000-000000000001',
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expiry_date: tokens.expiry_date ?? Date.now() + (tokens.expires_in * 1000),
    })

    return NextResponse.redirect(`${appUrl}/calendar?google_connected=1`)
  } catch (err) {
    console.error('Google Calendar callback error:', err)
    return NextResponse.redirect(`${appUrl}/calendar?error=callback_failed`)
  }
}
