/** Calls one of the app's own endpoints. Returns an error message to show, or null when it worked. */
export async function send<T = { id: string }>(method: 'POST' | 'PATCH' | 'DELETE', url: string, body: unknown): Promise<{ data: T | null; error: string | null }> {
  try {
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const json = await res.json().catch(() => ({}))
    return res.ok ? { data: json.data ?? null, error: null } : { data: null, error: json.error ?? "That change wasn't saved. Try again." }
  } catch {
    return { data: null, error: "That change wasn't saved. Check your connection and try again." }
  }
}
