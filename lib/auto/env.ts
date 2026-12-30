/** Reads a setting, and says which one is missing rather than failing later in a confusing way. */
export function env(name: string, fallback?: string) {
  const value = process.env[name] || fallback
  if (!value) throw new Error(`The setting ${name} is missing.`)
  return value
}
