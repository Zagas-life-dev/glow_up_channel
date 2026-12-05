/** Pure helpers for app/share-preview (route files may only export handlers). */

/** A same-site path only: no scheme, no `//host`, no backslashes. */
export function safePath(to: string | null): string {
  if (!to || !to.startsWith("/") || to.startsWith("//") || to.includes("\\") || to.length > 300) return "/"
  return to
}

export function previewTitle(name: string | null, title: string | null): string {
  const base = title ? `${title}` : "UP"
  return name ? `${name} shared this with you: ${base}` : base
}
