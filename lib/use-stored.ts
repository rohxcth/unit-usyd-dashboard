import { useMemo, useSyncExternalStore } from 'react'

const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }

/** A list remembered in this browser. */
export function useStoredList(key: string, initial: string[]): [string[], (next: string[]) => void] {
  const raw = useSyncExternalStore(subscribe, () => { try { return localStorage.getItem(key) } catch { return null } }, () => null)
  const value = useMemo(() => {
    try { const v = JSON.parse(raw ?? 'null'); if (Array.isArray(v)) return v as string[] } catch {}
    return initial
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raw])
  return [value, (next) => { try { localStorage.setItem(key, JSON.stringify(next)) } catch {} ; listeners.forEach((fn) => fn()) }]
}
