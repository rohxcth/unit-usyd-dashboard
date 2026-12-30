/**
 * Opens a sharing link the way OneDrive expects: it blocks programs that do not name themselves,
 * and hands out a cookie part-way that must be sent back. Cookies only go to the site that set them.
 */
export async function download(link: string) {
  const jars = new Map<string, Map<string, string>>()
  let url = new URL(link)
  for (let hop = 0; hop < 10; hop++) {
    const jar = jars.get(url.host) ?? new Map<string, string>()
    jars.set(url.host, jar)
    const cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ')
    const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(60_000), headers: { 'User-Agent': 'SponsorListSync/1.0', ...(cookie && { Cookie: cookie }) } })
    for (const line of res.headers.getSetCookie()) {
      const pair = line.split(';')[0], at = pair.indexOf('=')
      if (at > 0) jar.set(pair.slice(0, at), pair.slice(at + 1))
    }
    const next = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null
    if (!next) return res
    url = new URL(next, url)
  }
  throw new Error('The sponsor list link kept redirecting. It may need to be shared again.')
}
