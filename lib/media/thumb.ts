/**
 * A small square of a listing's picture for lists (tracker, playlists, feed).
 * Stock photo CDNs crop server-side, so lists spend little data; other images
 * (organisers' flyers) come as they are and the <img> crops with object-cover.
 */
export function thumbUrl(url: string, size = 96): string {
  try {
    const u = new URL(url)
    if (u.hostname === "images.unsplash.com" || u.hostname === "images.pexels.com") {
      u.searchParams.set("w", String(size * 2))
      u.searchParams.set("h", String(size * 2))
      u.searchParams.set("fit", "crop")
      if (u.hostname === "images.pexels.com") u.searchParams.set("auto", "compress")
    }
    return u.toString()
  } catch {
    return url
  }
}
