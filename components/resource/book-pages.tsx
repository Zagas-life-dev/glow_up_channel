"use client"

/**
 * An open book at the top of a document's page: its real pages, side by side. Swipe to
 * look through them, tap one to read from there.
 */

import { useEffect, useMemo, useRef, useState } from "react"
import { Document, Page, pdfjs } from "react-pdf"
import { RiArrowLeftSLine, RiArrowRightSLine } from "react-icons/ri"
import { HeroFrame } from "@/components/content-detail/listing-hero"
import type { ViewerSource } from "@/components/resource/ResourceViewer"
import { cn } from "@/lib/utils"

pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString()

const A4 = 1 / Math.SQRT2
const GAP = 12
/** Space above the pages, and below them where the sheet comes up. */
const ABOVE = 12
const BELOW = 38
/** Pages drawn beyond the ones in sight, each side. */
const SPARE = 2

export default function BookPages({
  source,
  pageCount,
  onOpen,
  onError,
}: {
  source: ViewerSource
  pageCount: number | null
  onOpen: (page: number) => void
  onError: () => void
}) {
  const row = useRef<HTMLDivElement>(null)
  const [file, setFile] = useState<Blob | null>(null)
  const [total, setTotal] = useState(pageCount ?? 4)
  const [aspect, setAspect] = useState(A4)
  const [size, setSize] = useState({ width: 375, height: 240 })
  const [left, setLeft] = useState(0)

  const failed = useRef(onError)
  useEffect(() => {
    failed.current = onError
  })
  useEffect(() => {
    let live = true
    source.loadContent().then(
      (blob) => live && setFile(blob),
      () => live && failed.current(),
    )
    return () => {
      live = false
    }
  }, [source])

  useEffect(() => {
    const el = row.current
    if (!el) return
    const observer = new ResizeObserver(() => setSize({ width: el.clientWidth, height: el.clientHeight }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const height = Math.max(120, size.height - ABOVE - BELOW)
  // Slides are wider than the frame's share of the screen allows for; a sheet of paper is not.
  const width = Math.round(Math.min(height * aspect, size.width * 0.72))
  const step = width + GAP
  const first = Math.min(total, Math.round(left / step) + 1)
  const inSight = Math.ceil(size.width / step)
  const pages = useMemo(() => Array.from({ length: total }, (_, i) => i + 1), [total])
  const go = (way: 1 | -1) => row.current?.scrollBy({ left: way * step * Math.max(1, inSight - 2), behavior: "smooth" })
  const arrow =
    "absolute top-1/2 z-[2] hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-[#FBFAF7] text-[#0B1233] disabled:opacity-0 lg:grid"

  const pagesRow = (drawn: boolean) => (
    <div className="flex w-max gap-3 pl-[72px] pr-6 lg:pl-[84px]">
      {pages.map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onOpen(n)}
          aria-label={`Read from page ${n}`}
          className={cn("relative shrink-0 snap-start overflow-hidden rounded-[6px] bg-[#FBFAF7] shadow-[0_8px_22px_rgba(0,0,0,0.35)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-up-orange", !drawn && "animate-pulse motion-reduce:animate-none")}
          style={{ width, height: Math.round(width / aspect) }}
        >
          {drawn && n >= first - SPARE && n <= first + inSight + SPARE ? (
            <Page
              pageNumber={n}
              width={width}
              renderTextLayer={false}
              renderAnnotationLayer={false}
              loading={null}
              onLoadSuccess={(page) => n === 1 && setAspect(page.originalWidth / page.originalHeight)}
            />
          ) : null}
        </button>
      ))}
    </div>
  )

  return (
    <HeroFrame className="bg-[#141D4A]">
      <div
        ref={row}
        onScroll={(event) => setLeft(event.currentTarget.scrollLeft)}
        className="absolute inset-0 snap-x snap-proximity scroll-pl-[72px] overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] lg:scroll-pl-[84px] [&::-webkit-scrollbar]:hidden"
        style={{ paddingTop: ABOVE }}
      >
        <Document file={file} onLoadSuccess={(pdf) => setTotal(pdf.numPages)} onLoadError={onError} loading={pagesRow(false)} noData={pagesRow(false)} error={pagesRow(false)}>
          {pagesRow(true)}
        </Document>
      </div>
      <button type="button" onClick={() => go(-1)} disabled={left < 8} aria-label="Earlier pages" className={cn(arrow, "left-4")}>
        <RiArrowLeftSLine className="h-6 w-6" aria-hidden />
      </button>
      <button type="button" onClick={() => go(1)} disabled={first + inSight > total + 1} aria-label="Later pages" className={cn(arrow, "right-4")}>
        <RiArrowRightSLine className="h-6 w-6" aria-hidden />
      </button>
      <span className="pointer-events-none absolute bottom-8 right-3 z-[2] rounded-full bg-[#0B1233]/85 px-2.5 py-1 text-[12px] font-bold tabular-nums text-[#FBFAF7] lg:bottom-3">
        Page {first} of {total}
      </span>
    </HeroFrame>
  )
}
