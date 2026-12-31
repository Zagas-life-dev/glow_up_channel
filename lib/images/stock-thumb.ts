/** Cropped to size by the stock CDN itself, so the feeds spend little data. A small square unless told otherwise. */
export function stockThumbUrl(url: string, width = 160, height = 160): string {
  try {
    const u = new URL(url)
    if (u.hostname === 'images.unsplash.com' || u.hostname === 'images.pexels.com') {
      u.searchParams.set('w', String(width))
      u.searchParams.set('h', String(height))
      u.searchParams.set('fit', 'crop')
      if (u.hostname === 'images.pexels.com') u.searchParams.set('auto', 'compress')
    }
    return u.toString()
  } catch {
    return url
  }
}
