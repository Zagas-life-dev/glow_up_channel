/**
 * A smaller copy of a Cloudinary upload, for showing at `width` CSS pixels.
 *
 * Uploads are stored as sent (a playlist cover was 265 KB for a 176 px tile),
 * and Cloudinary resizes on request: `w_` caps the width at twice the display
 * size for sharp phone screens, `c_limit` never upscales, and `f_auto,q_auto`
 * serve WebP/AVIF at a sensible quality. Anything that is not a plain Cloudinary
 * image upload, or already carries a transformation, comes back unchanged.
 */
const UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/
/** A first path segment like `w_400,c_fill` is a transformation, not a folder or version. */
const TRANSFORM = /^[a-z]{1,3}_[^/]*$/

export function sizedImage(url: string | null | undefined, width: number): string {
  if (!url) return ""
  const m = UPLOAD.exec(url)
  if (!m) return url
  const first = m[2].split("/")[0]
  if (TRANSFORM.test(first)) return url
  const w = Math.min(2000, Math.round(width * 2))
  return `${m[1]}f_auto,q_auto,c_limit,w_${w}/${m[2]}`
}
