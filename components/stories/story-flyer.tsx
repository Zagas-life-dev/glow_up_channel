/**
 * Warm the browser cache for the next slide's flyer, so it is ready on arrival.
 * The looks themselves live in story-flyer-looks.tsx.
 */
export function preloadFlyer(src: string | null | undefined) {
  if (!src || typeof window === "undefined") return
  const img = new Image()
  img.referrerPolicy = "no-referrer"
  img.decoding = "async"
  img.src = src
}
