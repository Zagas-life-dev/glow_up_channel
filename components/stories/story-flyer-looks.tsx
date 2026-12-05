"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"

/**
 * Six ways to show a listing's flyer on a story slide. Each slide gets one,
 * picked at random but stable (see pickFlyerLooks), so a story alternates looks:
 *
 *   framed  the flyer in a rounded box above the write-up, drifting along its long side
 *   bleed   the flyer fills the story and pans; a dark fade carries the title
 *   stage   the whole flyer, uncropped, over a blurred copy of itself; slow push in
 *   poster  a tilted poster card in the story colour with a countdown sticker
 *   split   the flyer on the top part, panning; the title in the story colour below
 *   reveal  act 1 shows the whole flyer, act 2 zooms in and pans; the details sit
 *           on a frosted glass sheet from the start
 *
 * The image is shown from where it lives on the web (never copied), credited to
 * the listing's own site. Every animation pauses with the story and holds still
 * for "reduce motion". A flyer that fails to load hands the slide back to text.
 *
 * Each look has two layers on the whole story pane, laid out like the design
 * board (docs/stories-flyer-designs.html): a backdrop under everything and a
 * foreground over the slide but under the header and buttons.
 */

export const FLYER_LOOKS = ["framed", "bleed", "stage", "poster", "split", "reveal"] as const
export type FlyerLook = (typeof FLYER_LOOKS)[number]

/** A small, stable hash: the same id always gets the same number. */
function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/**
 * One look per item with a flyer, in story order: random per item and day, but
 * stable (going back shows the same look) and never the same look twice in a row.
 */
export function pickFlyerLooks(items: { id: string; image: string | null }[], salt: string): (FlyerLook | null)[] {
  let prev: FlyerLook | null = null
  return items.map((item) => {
    if (!item.image) return null
    let i = hash(`${salt}:${item.id}`) % FLYER_LOOKS.length
    if (FLYER_LOOKS[i] === prev) i = (i + 1 + (hash(item.id) % (FLYER_LOOKS.length - 1))) % FLYER_LOOKS.length
    prev = FLYER_LOOKS[i]
    return prev
  })
}

export function flyerCredit(src: string, sourceUrl?: string | null): string {
  const hostOf = (u: string | null | undefined) => {
    try {
      return u ? new URL(u).hostname.replace(/^www\./, "") : ""
    } catch {
      return ""
    }
  }
  return hostOf(sourceUrl) || hostOf(src)
}

const reduceMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/** Collects a slide's animations so they all pause and play with the story. */
function useStoryAnimations(paused: boolean) {
  const anims = useRef<Animation[]>([])
  const pausedRef = useRef(paused)
  useEffect(() => {
    pausedRef.current = paused
    for (const a of anims.current) {
      if (paused) a.pause()
      else if (a.playState === "paused") a.play()
    }
  }, [paused])
  useEffect(() => () => anims.current.forEach((a) => a.cancel()), [])
  return useCallback((a: Animation | null) => {
    if (!a) return
    if (pausedRef.current) a.pause()
    anims.current.push(a)
  }, [])
}

/** Cover-fit `img` in `box`, then drift along the long side over `ms` (a slow push when it barely overflows). */
function coverPan(img: HTMLImageElement, box: HTMLElement, ms: number): Animation | null {
  const bw = box.clientWidth
  const bh = box.clientHeight
  if (!bw || !bh || !img.naturalWidth) return null
  const s = Math.max(bw / img.naturalWidth, bh / img.naturalHeight)
  const w = img.naturalWidth * s
  const h = img.naturalHeight * s
  img.style.width = `${w}px`
  img.style.height = `${h}px`
  const ox = w - bw
  const oy = h - bh
  let frames: Keyframe[]
  if (Math.max(ox, oy) < Math.min(bw, bh) * 0.12) {
    const t = `translate(${-ox / 2}px, ${-oy / 2}px)`
    frames = [{ transform: `${t} scale(1)` }, { transform: `${t} scale(1.12)` }]
  } else if (oy >= ox) {
    frames = [{ transform: `translate(${-ox / 2}px, 0px)` }, { transform: `translate(${-ox / 2}px, ${-oy}px)` }]
  } else {
    frames = [{ transform: `translate(0px, ${-oy / 2}px)` }, { transform: `translate(${-ox}px, ${-oy / 2}px)` }]
  }
  if (reduceMotion()) {
    img.style.transform = frames[0].transform as string
    return null
  }
  return img.animate(frames, { duration: ms, easing: "cubic-bezier(0.45, 0, 0.55, 1)", fill: "both" })
}

/** Data saver on, or "reduce motion": show a video's still frame instead. */
const preferStill = () =>
  reduceMotion() ||
  (typeof navigator !== "undefined" && !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData)

/** A muted, looping stock video that fills its box and pauses with the story. */
function VideoFill({ src, poster, paused, onFail }: { src: string; poster: string; paused: boolean; onFail: () => void }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const v = ref.current
    if (!v) return
    if (paused) v.pause()
    else v.play().catch(() => {})
  }, [paused])
  return (
    <video
      ref={ref}
      src={src}
      poster={poster}
      muted
      loop
      playsInline
      autoPlay={!paused}
      preload="auto"
      onError={onFail}
      className="absolute inset-0 h-full w-full object-cover"
    />
  )
}

/** The flyer or photo panning, or the stock video playing, filling its box. */
function MediaFill(props: { src: string; video?: string | null; durationMs: number; paused: boolean; add: (a: Animation | null) => void; onFail: () => void }) {
  const { src, video, durationMs, paused, add, onFail } = props
  const [still] = useState(preferStill)
  if (video && !still) {
    return (
      <div className="absolute inset-0 overflow-hidden">
        <VideoFill src={video} poster={src} paused={paused} onFail={onFail} />
      </div>
    )
  }
  return <PanImage src={src} durationMs={durationMs} add={add} onFail={onFail} />
}

/** An <img> that fills its box and pans once loaded. */
function PanImage({
  src,
  durationMs,
  add,
  onFail,
  className,
}: {
  src: string
  durationMs: number
  add: (a: Animation | null) => void
  onFail: () => void
  className?: string
}) {
  const boxRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (ready && imgRef.current && boxRef.current) add(coverPan(imgRef.current, boxRef.current, durationMs))
  }, [ready, add, durationMs])
  return (
    <div ref={boxRef} className={cn("absolute inset-0 overflow-hidden", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={src}
        alt=""
        draggable={false}
        referrerPolicy="no-referrer"
        decoding="async"
        onLoad={() => setReady(true)}
        onError={onFail}
        className={cn("absolute left-0 top-0 max-w-none transition-opacity duration-300", ready ? "opacity-100" : "opacity-0")}
      />
    </div>
  )
}

export interface FlyerProps {
  look: FlyerLook
  src: string
  sourceUrl?: string | null
  /** A stock photo's credit ("Name / Unsplash"); credited instead of the listing's site. */
  photoCredit?: string | null
  /** A stock video to play instead of panning `src` (its still frame). */
  video?: string | null
  durationMs: number
  paused: boolean
  /** Kind · place, organiser, title. */
  meta: ReactNode
  blurb: ReactNode
  /** Countdown and carry-over pills. */
  pills: ReactNode
  /** The countdown text alone, for the poster's sticker. */
  countdown: string | null
  /** Story colour classes: the pill (sticker) and the slide background (split block, reveal sheet). */
  pillClass: string
  bgClass: string
  onFail: () => void
}

/*
 * Both layers sit on the whole story pane, laid out like the design board
 * (docs/stories-flyer-designs.html). TOP is where the header ends and BOTTOM
 * where the buttons start, so text never runs under either.
 */
const TOP = "calc(max(0.75rem, env(safe-area-inset-top)) + 58px)"
const BOTTOM = "calc(max(1rem, env(safe-area-inset-bottom)) + 96px)"

/** Behind everything on the pane: the parts of a look that run edge to edge. */
export function FlyerBackdrop({ look, src, video, durationMs, paused, onFail, bgClass }: Pick<FlyerProps, "look" | "src" | "video" | "durationMs" | "paused" | "onFail" | "bgClass">) {
  const add = useStoryAnimations(paused)
  if (look === "bleed") {
    return (
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <MediaFill src={src} video={video} durationMs={durationMs} paused={paused} add={add} onFail={onFail} />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.55)_0%,rgba(0,0,0,0)_22%,rgba(0,0,0,0)_40%,rgba(10,4,6,.86)_72%,rgba(10,4,6,.95)_100%)]" />
      </div>
    )
  }
  if (look === "stage") {
    return (
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div
          className="absolute -inset-[30px] scale-110 bg-cover bg-center [filter:blur(26px)_saturate(1.3)_brightness(.55)]"
          style={{ backgroundImage: `url("${src.replace(/"/g, "%22")}")` }}
        />
        {/* A light flyer blurs to grey; this keeps white text readable on it. */}
        <div className="absolute inset-0 bg-black/40" />
      </div>
    )
  }
  if (look === "split") {
    return (
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-[58%] overflow-hidden">
          <MediaFill src={src} video={video} durationMs={durationMs} paused={paused} add={add} onFail={onFail} />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,.5),rgba(0,0,0,0)_26%)]" />
        </div>
        {/* The lower block: the story colour, a shade deeper. */}
        <div className={cn("absolute inset-x-0 bottom-0 top-[58%]", bgClass)}>
          <div className="absolute inset-0 bg-black/40" />
        </div>
      </div>
    )
  }
  if (look === "reveal") return <RevealBackdrop src={src} durationMs={durationMs} add={add} onFail={onFail} />
  return null
}

const Pane = ({ children }: { children: ReactNode }) => (
  <div className="pointer-events-none absolute inset-0 z-[15]">{children}</div>
)

/**
 * Over the slide, under the header and buttons: the flyer cards, the text and
 * the credit. Taps pass through to the story underneath.
 */
export function FlyerForeground(props: FlyerProps) {
  const { look, src, sourceUrl, photoCredit, video, durationMs, paused, meta, blurb, pills, countdown, pillClass, bgClass, onFail } = props
  const add = useStoryAnimations(paused)
  const host = flyerCredit(src, sourceUrl)
  const stageImg = useRef<HTMLImageElement>(null)
  const [stageReady, setStageReady] = useState(false)
  const credit = photoCredit ? `${video ? "Video" : "Photo"}: ${photoCredit}` : host ? `Flyer via ${host}` : ""
  const chip = "rounded-full bg-black/55 px-[7px] py-[2px] text-[10px] font-semibold text-white/85 backdrop-blur-md"
  const textIn = "motion-safe:animate-[story-in_260ms_ease-out]"

  // Stage: a slow push in on the uncropped flyer.
  useEffect(() => {
    if (look !== "stage" || !stageReady || !stageImg.current || reduceMotion()) return
    add(stageImg.current.animate([{ transform: "scale(1)" }, { transform: "scale(1.06)" }], { duration: durationMs, easing: "ease-in-out", fill: "both" }))
  }, [look, stageReady, add, durationMs])

  if (look === "framed") {
    return (
      <Pane>
        <div className="absolute inset-x-[18px] flex flex-col" style={{ top: TOP, bottom: BOTTOM }}>
          <div className="relative mb-3.5 min-h-[120px] flex-1 overflow-hidden rounded-2xl bg-white/[.06] shadow-[inset_0_0_0_1px_rgba(255,255,255,.12)] [@media(max-height:600px)]:hidden">
            <MediaFill src={src} video={video} durationMs={durationMs} paused={paused} add={add} onFail={onFail} />
            {credit ? <span className={cn("absolute bottom-2 right-2", chip)}>{credit}</span> : null}
          </div>
          <div className={cn("shrink-0", textIn)}>
            {meta}
            {blurb}
            <div className="mt-3 flex flex-wrap gap-2">{pills}</div>
          </div>
        </div>
      </Pane>
    )
  }

  if (look === "bleed") {
    return (
      <Pane>
        {credit ? <span className={cn("absolute left-[18px]", chip)} style={{ top: TOP }}>{credit}</span> : null}
        <div className={cn("absolute inset-x-[18px]", textIn)} style={{ bottom: BOTTOM }}>
          <div className="mb-2 flex flex-wrap gap-2">{pills}</div>
          {meta}
        </div>
      </Pane>
    )
  }

  if (look === "stage") {
    return (
      <Pane>
        <div className="absolute inset-x-4 grid place-items-center" style={{ top: TOP, bottom: `calc(${BOTTOM} + 128px)` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={stageImg}
            src={src}
            alt=""
            draggable={false}
            referrerPolicy="no-referrer"
            decoding="async"
            onLoad={() => setStageReady(true)}
            onError={onFail}
            className={cn(
              "max-h-full max-w-full rounded-xl shadow-[0_18px_40px_-10px_rgba(0,0,0,.7)] transition-opacity duration-300",
              stageReady ? "opacity-100" : "opacity-0",
            )}
          />
        </div>
        {credit ? <span className={cn("absolute right-5", chip)} style={{ top: `calc(${TOP} + 4px)` }}>{credit}</span> : null}
        <div className={cn("absolute inset-x-[18px] [&_h2]:line-clamp-2 [&_h2]:text-[21px]", textIn)} style={{ bottom: BOTTOM }}>
          {meta}
          <div className="mt-2.5 flex flex-wrap gap-2">{pills}</div>
        </div>
      </Pane>
    )
  }

  if (look === "poster") {
    const sticker = countdown ? countdown.replace(/ in /i, "\nin ") : null
    return (
      <Pane>
        <div className="absolute inset-x-10 h-[46%]" style={{ top: `calc(${TOP} + 12px)` }}>
          <div className="absolute inset-0 -rotate-3 overflow-hidden rounded-[14px] bg-white shadow-[0_22px_40px_-14px_rgba(0,0,0,.6),0_0_0_6px_#fff]">
            <MediaFill src={src} video={video} durationMs={durationMs} paused={paused} add={add} onFail={onFail} />
          </div>
          {sticker ? (
            <span
              className={cn(
                "absolute -bottom-6 -right-4 rotate-[8deg] whitespace-pre-line rounded-[10px] px-3 py-2.5 text-center font-display text-[12px] font-extrabold leading-[1.15] shadow-[0_8px_18px_-6px_rgba(0,0,0,.5)]",
                pillClass,
              )}
            >
              {sticker}
            </span>
          ) : null}
          {credit ? <span className="absolute -bottom-8 left-1.5 text-[10px] font-semibold text-white/70">{credit}</span> : null}
        </div>
        <div className={cn("absolute inset-x-[18px]", textIn)} style={{ bottom: BOTTOM }}>
          {meta}
          {blurb}
        </div>
      </Pane>
    )
  }

  if (look === "split") {
    return (
      <Pane>
        {credit ? <span className={cn("absolute right-2.5 top-[calc(58%-26px)]", chip)}>{credit}</span> : null}
        <div className="absolute left-[18px] top-[calc(58%-15px)] flex flex-wrap gap-2">{pills}</div>
        <div className={cn("absolute inset-x-[18px] overflow-hidden", textIn)} style={{ top: "calc(58% + 28px)", bottom: BOTTOM }}>
          {meta}
          {blurb}
        </div>
      </Pane>
    )
  }

  // reveal
  return (
    <Pane>
      {credit ? <span className={cn("absolute right-3.5", chip)} style={{ top: TOP }}>{credit}</span> : null}
      <div
        className={cn("absolute inset-x-2.5 overflow-hidden rounded-[22px] p-4 backdrop-blur-2xl ring-1 ring-white/15 shadow-[0_-8px_30px_-10px_rgba(0,0,0,.6)] [&_h2]:line-clamp-2 [&_h2]:text-[20px]", textIn)}
        style={{ bottom: `calc(${BOTTOM} - 6px)` }}
      >
        {/* Frosted glass with a light tint of the story colour, so the flyer shows through. */}
        <div className={cn("absolute inset-0 opacity-[.38]", bgClass)} />
        <div className="absolute inset-0 bg-black/20" />
        <div className="relative">
          {meta}
          <div className="mt-2.5 flex flex-wrap gap-2">{pills}</div>
        </div>
      </div>
    </Pane>
  )
}

/** Reveal, act 1 then act 2: the whole flyer, then zoomed in and panning. */
function RevealBackdrop({ src, durationMs, add, onFail }: { src: string; durationMs: number; add: (a: Animation | null) => void; onFail: () => void }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const box = boxRef.current
    const img = imgRef.current
    if (!ready || !box || !img || !img.naturalWidth) return
    const bw = box.clientWidth
    const bh = box.clientHeight
    const nw = img.naturalWidth
    const nh = img.naturalHeight
    img.style.width = `${nw}px`
    img.style.height = `${nh}px`
    const fit = Math.min(bw / nw, bh / nh)
    const cover = Math.max(bw / nw, bh / nh) * 1.15
    const tall = nh / bh > nw / bw
    // Half the overflow at the zoomed scale, in the image's own pixels.
    const over = tall ? (nh * cover - bh) / 2 / cover : (nw * cover - bw) / 2 / cover
    const t = (x: number, y: number, k: number) => `translate(-50%, -50%) scale(${k}) translate(${x}px, ${y}px)`
    if (reduceMotion()) {
      img.style.transform = t(0, 0, fit)
      return
    }
    add(
      img.animate(
        [
          { transform: t(0, 0, fit), offset: 0 },
          { transform: t(0, 0, fit), offset: 0.3 },
          { transform: tall ? t(0, over, cover) : t(over, 0, cover), offset: 0.5 },
          { transform: tall ? t(0, -over, cover) : t(-over, 0, cover), offset: 1 },
        ],
        { duration: durationMs, easing: "ease-in-out", fill: "both" },
      ),
    )
  }, [ready, add, durationMs])
  return (
    <div ref={boxRef} className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-black">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={src}
        alt=""
        draggable={false}
        referrerPolicy="no-referrer"
        decoding="async"
        onLoad={() => setReady(true)}
        onError={onFail}
        className={cn("absolute left-1/2 top-1/2 max-w-none transition-opacity duration-300", ready ? "opacity-100" : "opacity-0")}
        style={{ transform: "translate(-50%, -50%)" }}
      />
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/60 to-transparent" />
      {/* Keeps the Save / Register buttons readable over the flyer. */}
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/75 to-transparent" />
    </div>
  )
}
