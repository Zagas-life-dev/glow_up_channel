"use client"

/**
 * Swipe a reel to the left and its listing's page comes in from the right.
 *
 * The page under the finger is a stand-in with the listing's title and picture
 * (components/feed/reel-peek.tsx). Once it has covered the screen the reel's own link is
 * pressed, so a swipe opens, counts and comes back exactly like a tap.
 *
 * use-reel-swipe decides that a gesture goes sideways, then calls begin, move and end.
 */

import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import { slideLeft, type SideSwipe } from "@/hooks/use-reel-swipe"
import { trackReel } from "@/lib/traffic"

/** The page is as good as open with this share of the way left to go. */
const OPEN_ENOUGH = 0.03
/** A listing that has not opened after this long gives the reel back. */
const GIVE_UP_MS = 10_000
const MAX_FRAME_MS = 34
/** A swipe pulled at least this far and then let go was a try, not a wobble. */
const TRIED_PX = 24

/** `flyer`: the picture is the organiser's flyer, shown whole. */
export type Peek = { title: string; provider: string | null; picture: string | null; flyer: boolean }

export function useReelOpen(currentSlide: () => HTMLElement | null) {
  const router = useRouter()
  /** The box the page slides in; the page itself is its first child. */
  const box = useRef<HTMLDivElement>(null)
  const [peek, setPeek] = useState<Peek | null>(null)
  const frame = useRef(0)
  const giveUp = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const at = useRef<{ slide: HTMLElement; link: HTMLAnchorElement; width: number; x: number; far: number; by: "swipe" | "key" } | null>(null)

  const paint = useCallback((x: number) => {
    const now = at.current
    const page = box.current?.firstElementChild as HTMLElement | null | undefined
    if (!now || !page) return
    now.x = Math.max(0, Math.min(now.width, x))
    now.far = Math.max(now.far, now.x)
    now.slide.style.transform = `translate3d(${-now.x}px,0,0)`
    page.style.transform = `translate3d(${now.width - now.x}px,0,0)`
  }, [])

  const letGo = useCallback(() => {
    cancelAnimationFrame(frame.current)
    clearTimeout(giveUp.current)
    if (at.current) at.current.slide.style.transform = ""
    at.current = null
    if (box.current) box.current.style.visibility = "hidden"
    setPeek(null)
  }, [])

  const side = useRef<SideSwipe | null>(null)
  useEffect(() => {
    side.current = {
      begin: (by) => {
        letGo()
        const slide = currentSlide()
        const link = slide?.querySelector<HTMLAnchorElement>("a[data-reel-open]")
        const holder = box.current
        // A question or the weekly goal has no page to open.
        if (!slide || !link || !holder) return false
        router.prefetch(link.getAttribute("href") ?? link.href)
        // The box is on the body, outside the shell that knows how wide the sidebar is.
        holder.style.left = getComputedStyle(slide).getPropertyValue("--app-content-left") || "0px"
        holder.style.visibility = "visible"
        at.current = { slide, link, width: Math.max(1, holder.clientWidth), x: 0, far: 0, by }
        const flyer = slide.querySelector<HTMLImageElement>("[data-reel-flyer] img")?.currentSrc
        setPeek({
          title: link.getAttribute("aria-label") ?? "",
          provider: link.dataset.provider || null,
          picture: flyer || slide.querySelector<HTMLImageElement>("[data-reel-photo]")?.currentSrc || null,
          flyer: !!flyer,
        })
        paint(0)
        return true
      },
      move: paint,
      end: (open, velocity) => {
        const now = at.current
        if (!now) return
        if (open) trackReel("open", { zone: now.by })
        else if (now.far >= TRIED_PX) trackReel("swipe_back")
        const to = open ? now.width : 0
        const from = now.x - to
        // Never faster than the slide can stop: it must not overshoot.
        const fastest = 0.014 * Math.abs(from)
        const speed = Math.max(-fastest, Math.min(fastest, velocity))
        let last = performance.now()
        let elapsed = 0
        let opened = false
        const tick = (time: number) => {
          elapsed += Math.max(0, Math.min(MAX_FRAME_MS, time - last))
          last = time
          const left = slideLeft(from, speed, elapsed)
          paint(to + left)
          if (open && !opened && Math.abs(left) < now.width * OPEN_ENOUGH) {
            opened = true
            now.link.click()
            giveUp.current = setTimeout(letGo, GIVE_UP_MS)
          }
          if (Math.abs(left) >= 0.5) frame.current = requestAnimationFrame(tick)
          else if (open) paint(to)
          else letGo()
        }
        cancelAnimationFrame(frame.current)
        frame.current = requestAnimationFrame(tick)
      },
    }
  }, [currentSlide, letGo, paint, router])

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      clearTimeout(giveUp.current)
    },
    [],
  )

  return { side, box, peek }
}
