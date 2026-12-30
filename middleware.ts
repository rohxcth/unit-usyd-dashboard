import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()
  const path = request.nextUrl.pathname

  // Public routes
  if (path.startsWith('/login') || path.startsWith('/auth')) {
    if (user) return NextResponse.redirect(new URL('/', request.url))
    return supabaseResponse
  }

  // Not logged in → login
  if (!user) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // New members pick a role, then wait for the President to approve them
  const { data: profile } = await supabase
    .from('profiles')
    .select('status, requested_role')
    .eq('id', user.id)
    .single()

  const go = (to: string) => path.startsWith('/api')
    ? NextResponse.json({ error: "You don't have access yet" }, { status: 403 })
    : NextResponse.redirect(new URL(to, request.url))

  if (profile?.status === 'active') {
    if (path.startsWith('/pending') || path.startsWith('/onboarding')) return go('/')
  } else if (profile?.status === 'pending') {
    if (!profile.requested_role && !path.startsWith('/onboarding')) return go('/onboarding')
    if (profile.requested_role && !path.startsWith('/pending') && !path.startsWith('/onboarding')) return go('/pending')
  } else if (!path.startsWith('/pending')) {
    return go('/pending')
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico)$|api/auth|api/cron).*)'],
}
