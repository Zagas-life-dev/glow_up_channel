"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import { Button } from '@/components/ui/button'
import {
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiLoader4Line,
  RiErrorWarningLine,
  RiCloseLine,
  RiFullscreenLine,
  RiFullscreenExitLine,
  RiZoomInLine,
  RiZoomOutLine,
  RiAspectRatioLine,
  RiClockwise2Line,
} from 'react-icons/ri'
import { resourceSource } from '@/lib/resources/viewer-source'

// Configure the pdf.js worker. The `new URL(..., import.meta.url)` form lets the
// bundler (Turbopack/webpack) emit the worker as a local asset — no external CDN.
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString()

const IMAGE_FILE_TYPES = new Set(['jpeg', 'jpg', 'png', 'gif', 'webp', 'avif'])

// Padding (px, both sides) around a rendered page. Kept tight so pages are as
// large as possible on small screens; matches the `p-2` content padding below.
const PAGE_GUTTER = 16

/**
 * Smallest width a page is allowed to render at under fit-width.
 *
 * Plain fit-width is wrong on a phone: squeezing an A4 page into a 360px column
 * renders body text at roughly 5px, which is unreadable — the document is
 * "visible" and useless. Below this width we stop shrinking and let the page
 * overflow horizontally instead, so text stays legible and the reader pans. At
 * 640px an A4 page lands near 10-11px body text.
 *
 * Only fit-width is floored. Fit-page is an explicit "show me the whole sheet"
 * request, and zoom still scales freely in both directions from the floored
 * base, so nothing here prevents deliberately zooming out.
 */
const MIN_LEGIBLE_WIDTH = 640

/** Pages drawn either side of the one being read; the rest are sized placeholders. */
const RENDER_BEHIND = 2
const RENDER_AHEAD = 3

const ZOOM_MIN = 0.5
const ZOOM_MAX = 4
const ZOOM_STEP = 0.2

/** Zoom level a double-tap jumps to, and back from. */
const DOUBLE_TAP_ZOOM = 2
const DOUBLE_TAP_MS = 300

type FitMode = 'width' | 'page'

/**
 * Where the viewer gets its bytes and (optionally) its reading position.
 *
 * Abstracted so resources and gifts share one viewer: they are the same kind of
 * document behind different collections and different content proxies, and
 * forking the viewer would have meant fixing the mobile scaling problem twice.
 */
export type ViewerSource = {
  /** Stable identity for the document; state resets when it changes. */
  id: string
  /** Fetch the document bytes through whichever authenticated proxy owns it. */
  loadContent: () => Promise<Blob>
  /** Restore the last page read, if this source tracks progress. */
  loadProgress?: () => Promise<number | null>
  /** Persist the current page. Called debounced; failures are the caller's to swallow. */
  saveProgress?: (page: number, pageCount: number | null) => void
}

type ResourceViewerProps = {
  /**
   * Resource-backed shorthand. Supply this or `source`; `source` wins when both
   * are given.
   */
  resourceId?: string
  /** Generic document source — used by gifts, which are not resources. */
  source?: ViewerSource
  fileType?: string | null
  /** Total pages/slides if known up front (from the document's metadata). */
  initialPageCount?: number | null
  /** Open at this page instead of the last one read. */
  startPage?: number
  /** Given: the reader is a full-screen layer over the page, and this shuts it. */
  onClose?: () => void
}

export default function ResourceViewer({
  resourceId,
  source,
  fileType,
  initialPageCount = null,
  startPage,
  onClose,
}: ResourceViewerProps) {
  const isImage = IMAGE_FILE_TYPES.has(fileType ?? '')

  // Memoised so the effects below key off a stable object across renders.
  const activeSource = useMemo<ViewerSource | null>(() => {
    if (source) return source
    if (resourceId) return resourceSource(resourceId)
    return null
  }, [source, resourceId])

  const [objectUrl, setObjectUrl] = useState<string | null>(null)
  const [numPages, setNumPages] = useState<number | null>(initialPageCount)
  const [page, setPage] = useState(startPage ?? 1)
  const [pageInput, setPageInput] = useState('1')
  const [loadError, setLoadError] = useState(false)
  const [progressRestored, setProgressRestored] = useState(false)
  const [contentWidth, setContentWidth] = useState<number>(800)
  const [contentHeight, setContentHeight] = useState<number>(600)
  const [isFullscreen, setIsFullscreen] = useState(Boolean(onClose))

  // Chrome-style view controls.
  const [zoom, setZoom] = useState(1)
  const [fitMode, setFitMode] = useState<FitMode>('width')
  const [rotation, setRotation] = useState(0)
  const [aspect, setAspect] = useState<number | null>(null) // originalWidth / originalHeight
  // Per-page aspect, learned as pages load, so unrendered placeholders hold the
  // right height and the scroll position doesn't jump when they render.
  const [pageAspects, setPageAspects] = useState<Record<number, number>>({})

  const contentRef = useRef<HTMLDivElement | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** The save still waiting on that timer. */
  const unsaved = useRef<(() => void) | null>(null)
  /** One wrapper per page, index = page - 1, for scroll position and jumps. */
  const pageRefs = useRef<(HTMLDivElement | null)[]>([])
  /** A page to scroll to once the document has laid out (restored progress). */
  const pendingJump = useRef<number | null>(null)
  /** Latest page, readable inside layout effects without re-running them. */
  const pageRef = useRef(1)
  useEffect(() => { pageRef.current = page }, [page])

  const sourceId = activeSource?.id ?? null

  // Fetch the document bytes through the authenticated proxy (asset URL never exposed).
  useEffect(() => {
    if (!activeSource) return
    let cancelled = false
    let createdUrl: string | null = null
    setLoadError(false)
    setObjectUrl(null)
    activeSource
      .loadContent()
      .then((b) => {
        if (cancelled) return
        createdUrl = URL.createObjectURL(b)
        setObjectUrl(createdUrl)
      })
      .catch(() => { if (!cancelled) setLoadError(true) })
    return () => {
      cancelled = true
      if (createdUrl) URL.revokeObjectURL(createdUrl)
    }
  }, [activeSource])

  // Restore last reading position (PDF/doc only — images have no page concept,
  // and not every source tracks progress).
  useEffect(() => {
    if (!activeSource) return
    if (startPage) {
      pendingJump.current = startPage
      setProgressRestored(true)
      return
    }
    if (isImage || !activeSource.loadProgress) { setProgressRestored(true); return }
    let cancelled = false
    activeSource
      .loadProgress()
      .then((restored) => {
        if (cancelled) return
        if (restored && restored > 0) {
          setPage(restored)
          pendingJump.current = restored
        }
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setProgressRestored(true) })
    return () => { cancelled = true }
  }, [activeSource, isImage, startPage])

  // Keep the editable page box in sync with the actual page.
  useEffect(() => { setPageInput(String(page)) }, [page])

  // Track the content area's size so pages render crisply at the available width
  // and fit-to-page can use the available height. Observing the inner scroll area
  // means pages automatically resize when fullscreen toggles.
  useEffect(() => {
    if (isImage) return
    const el = contentRef.current
    if (!el) return
    const update = () => {
      setContentWidth(Math.min(el.clientWidth, isFullscreen ? 1600 : 1000))
      setContentHeight(el.clientHeight)
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [isImage, isFullscreen])

  const leaveFullscreen = useCallback(() => {
    if (onClose) onClose()
    else setIsFullscreen(false)
  }, [onClose])

  // Lock background scroll + allow Escape to exit while fullscreen.
  useEffect(() => {
    if (!isFullscreen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') leaveFullscreen() }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [isFullscreen, leaveFullscreen])

  // Persist reading progress (debounced, PDF/doc only).
  useEffect(() => {
    if (isImage || !progressRestored) return
    const save = activeSource?.saveProgress
    if (!save) return
    if (saveTimer.current) clearTimeout(saveTimer.current)
    const run = () => {
      saveTimer.current = null
      unsaved.current = null
      save(page, numPages)
    }
    unsaved.current = run
    saveTimer.current = setTimeout(run, 600)
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current) }
  }, [page, numPages, progressRestored, activeSource, isImage])

  // Shut within that moment: the last page turned still counts.
  useEffect(() => () => unsaved.current?.(), [])

  // Memoize so Document only reloads when the URL changes, not on page navigation.
  const fileProp = useMemo(
    () => (objectUrl && !isImage ? { url: objectUrl } : null),
    [objectUrl, isImage]
  )

  const onDocumentLoadSuccess = useCallback(({ numPages: n }: { numPages: number }) => {
    setNumPages(n)
    setPage((p) => Math.min(Math.max(1, p), n))
  }, [])

  const onPageLoadSuccess = useCallback((n: number, p: { originalWidth?: number; originalHeight?: number; width: number; height: number }) => {
    const w = p.originalWidth ?? p.width
    const h = p.originalHeight ?? p.height
    if (!w || !h) return
    setAspect((a) => a ?? w / h)
    setPageAspects((m) => (m[n] === w / h ? m : { ...m, [n]: w / h }))
  }, [])

  /** Scroll the reader so page `n` sits at the top. */
  const scrollToPage = useCallback((n: number, smooth = true) => {
    const el = contentRef.current
    const target = pageRefs.current[n - 1]
    if (!el || !target) return
    el.scrollTo({ top: Math.max(0, target.offsetTop - 8), behavior: smooth ? 'smooth' : 'auto' })
  }, [])

  const jumpTo = useCallback((n: number) => {
    const clamped = Math.min(Math.max(1, n), numPages ?? n)
    setPage(clamped)
    scrollToPage(clamped)
  }, [numPages, scrollToPage])

  const goPrev = useCallback(() => jumpTo(pageRef.current - 1), [jumpTo])
  const goNext = useCallback(() => jumpTo(pageRef.current + 1), [jumpTo])

  // Continuous scroll: the page counter follows whichever page fills the
  // upper part of the reader.
  useEffect(() => {
    const el = contentRef.current
    if (!el || isImage) return
    let frame = 0
    const onScroll = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const probe = el.scrollTop + el.clientHeight * 0.35
        let current = 1
        pageRefs.current.forEach((node, i) => {
          if (node && node.offsetTop <= probe) current = i + 1
        })
        if (current !== pageRef.current) setPage(current)
      })
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('scroll', onScroll)
    }
  }, [isImage, objectUrl])
  const toggleFullscreen = useCallback(() => (isFullscreen ? leaveFullscreen() : setIsFullscreen(true)), [isFullscreen, leaveFullscreen])
  const zoomIn = useCallback(() => setZoom((z) => Math.min(ZOOM_MAX, Math.round((z + ZOOM_STEP) * 100) / 100)), [])
  const zoomOut = useCallback(() => setZoom((z) => Math.max(ZOOM_MIN, Math.round((z - ZOOM_STEP) * 100) / 100)), [])
  const toggleFit = useCallback(() => {
    setZoom(1)
    setFitMode((m) => (m === 'width' ? 'page' : 'width'))
  }, [])
  const rotate = useCallback(() => setRotation((r) => (r + 90) % 360), [])

  /**
   * Touch gestures: two-finger pinch, and double-tap to toggle zoom.
   *
   * Attached natively rather than through React props because the pinch handler
   * has to call preventDefault to stop the browser zooming the whole page, and
   * React's touch listeners are registered passive.
   */
  useEffect(() => {
    const el = contentRef.current
    if (!el) return

    let pinchStartDistance = 0
    let pinchStartZoom = 1
    let lastTapAt = 0

    const distanceBetween = (touches: TouchList) => {
      const dx = touches[0].clientX - touches[1].clientX
      const dy = touches[0].clientY - touches[1].clientY
      return Math.hypot(dx, dy)
    }

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        pinchStartDistance = distanceBetween(e.touches)
        pinchStartZoom = zoom
        return
      }
      if (e.touches.length === 1) {
        const now = Date.now()
        if (now - lastTapAt < DOUBLE_TAP_MS) {
          // Snap between the fitted view and a readable close-up.
          setZoom((z) => (z > 1.05 ? 1 : DOUBLE_TAP_ZOOM))
          lastTapAt = 0
        } else {
          lastTapAt = now
        }
      }
    }

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || pinchStartDistance === 0) return
      e.preventDefault()
      const ratio = distanceBetween(e.touches) / pinchStartDistance
      const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, pinchStartZoom * ratio))
      setZoom(Math.round(next * 100) / 100)
    }

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinchStartDistance = 0
    }

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd, { passive: true })
    el.addEventListener('touchcancel', onTouchEnd, { passive: true })
    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [zoom])

  const commitPageInput = useCallback(() => {
    const n = parseInt(pageInput, 10)
    if (!Number.isNaN(n)) {
      jumpTo(n)
    } else {
      setPageInput(String(page))
    }
  }, [pageInput, page, jumpTo])

  // Scoped keyboard shortcuts (mirrors Chrome's PDF viewer); ignored while typing
  // in the page-number box.
  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return
    switch (e.key) {
      case 'ArrowRight':
      case 'PageDown':
        e.preventDefault(); goNext(); break
      case 'ArrowLeft':
      case 'PageUp':
        e.preventDefault(); goPrev(); break
      case '+':
      case '=':
        e.preventDefault(); zoomIn(); break
      case '-':
        e.preventDefault(); zoomOut(); break
      case '0':
        e.preventDefault(); setZoom(1); break
      case 'f':
      case 'F':
        e.preventDefault(); toggleFullscreen(); break
    }
  }, [goNext, goPrev, zoomIn, zoomOut, toggleFullscreen])

  // Compute the rendered page width from fit mode + zoom + rotation.
  const effectiveAspect = aspect == null ? null : rotation % 180 === 0 ? aspect : 1 / aspect
  const available = contentWidth - PAGE_GUTTER
  // The legibility floor: never let fit-width shrink a page below readable size,
  // and never let the floor inflate a page on a screen that is already wide
  // enough (max, not a bare constant).
  const fitWidthBase = Math.max(available, MIN_LEGIBLE_WIDTH)
  const availHeight = Math.max(240, contentHeight - PAGE_GUTTER)
  const fitPageBase = effectiveAspect ? Math.min(available, effectiveAspect * availHeight) : available
  const base = fitMode === 'page' ? fitPageBase : fitWidthBase
  const pageWidth = Math.max(120, base * zoom)

  // Restored progress: once the pages exist, scroll to where the reader left off.
  useEffect(() => {
    const n = pendingJump.current
    if (!n || !numPages || !progressRestored || !objectUrl) return
    const id = requestAnimationFrame(() => {
      if (!pageRefs.current[n - 1]) return
      scrollToPage(n, false)
      pendingJump.current = null
    })
    return () => cancelAnimationFrame(id)
  }, [numPages, progressRestored, objectUrl, pageAspects, scrollToPage])

  // Zoom, fit, rotation and resizes change every page's height; keep the
  // current page in view instead of drifting to wherever that offset lands.
  useEffect(() => {
    if (pendingJump.current) return
    scrollToPage(pageRef.current, false)
  }, [pageWidth, scrollToPage])

  /** Height a page will take before it renders, from its own (or the first page's) shape. */
  const placeholderHeight = (n: number) => {
    const a = pageAspects[n] ?? aspect ?? 1 / Math.SQRT2
    const shaped = rotation % 180 === 0 ? a : 1 / a
    return Math.round(pageWidth / shaped)
  }

  if (!activeSource) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-up-xl border border-border bg-card py-16 text-center">
        <RiErrorWarningLine className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">No document to display.</p>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className={onClose ? 'fixed inset-0 z-[70] flex flex-col items-center justify-center gap-3 bg-page text-center' : 'flex flex-col items-center justify-center gap-3 rounded-up-xl border border-border bg-card py-16 text-center'}>
        <RiErrorWarningLine className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Couldn&apos;t load this document. Please try again.</p>
        {onClose && <Button type="button" variant="outline" onClick={onClose}>Close</Button>}
      </div>
    )
  }


  const iconBtn = 'h-9 w-9 rounded-full text-muted-foreground hover:bg-card hover:text-foreground disabled:opacity-40'

  return (
    <div
      tabIndex={0}
      onKeyDown={onKeyDown}
      className={
        (isFullscreen
          ? 'fixed inset-0 z-[70] flex flex-col bg-page select-none'
          : 'overflow-hidden rounded-up-xl border border-border bg-up-fill select-none') + ' outline-none'
      }
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Toolbar — wraps on small screens. Page nav (left) + view controls (right). */}
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-border bg-up-bar px-2 py-2 backdrop-blur-xl sm:px-3">
        <div className="flex items-center gap-1">
          {!isImage && (
            <>
              <Button type="button" variant="ghost" size="icon" onClick={goPrev} disabled={page <= 1} aria-label="Previous page" className={iconBtn}>
                <RiArrowLeftSLine className="h-5 w-5" />
              </Button>
              <div className="flex items-center gap-1 text-sm text-foreground">
                <input
                  type="text"
                  inputMode="numeric"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value.replace(/[^0-9]/g, ''))}
                  onBlur={commitPageInput}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitPageInput(); (e.target as HTMLInputElement).blur() } }}
                  aria-label="Page number"
                  className="h-9 w-10 rounded-up-sm border-[1.5px] border-border bg-card text-center text-sm tabular-nums outline-none focus:border-up-orange"
                />
                <span className="text-muted-foreground">/ {numPages ?? '—'}</span>
              </div>
              <Button type="button" variant="ghost" size="icon" onClick={goNext} disabled={numPages != null && page >= numPages} aria-label="Next page" className={iconBtn}>
                <RiArrowRightSLine className="h-5 w-5" />
              </Button>
            </>
          )}
          {isImage && <span className="px-1 text-sm font-medium text-foreground">Image</span>}
        </div>

        <div className="flex items-center gap-1">
          {!isImage && (
            <>
              <Button type="button" variant="ghost" size="icon" onClick={zoomOut} disabled={zoom <= ZOOM_MIN} aria-label="Zoom out" className={iconBtn}>
                <RiZoomOutLine className="h-5 w-5" />
              </Button>
              <span className="w-11 text-center text-xs font-medium tabular-nums text-muted-foreground">{Math.round(zoom * 100)}%</span>
              <Button type="button" variant="ghost" size="icon" onClick={zoomIn} disabled={zoom >= ZOOM_MAX} aria-label="Zoom in" className={iconBtn}>
                <RiZoomInLine className="h-5 w-5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={toggleFit}
                aria-label={fitMode === 'width' ? 'Fit page' : 'Fit width'}
                title={fitMode === 'width' ? 'Fit page' : 'Fit width'}
                className={iconBtn + (fitMode === 'page' ? ' text-up-orange-ink' : '')}
              >
                <RiAspectRatioLine className="h-5 w-5" />
              </Button>
              <Button type="button" variant="ghost" size="icon" onClick={rotate} aria-label="Rotate" className={iconBtn}>
                <RiClockwise2Line className="h-5 w-5" />
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleFullscreen}
            aria-label={onClose ? 'Close the reader' : isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className={iconBtn}
          >
            {onClose ? <RiCloseLine className="h-6 w-6" /> : isFullscreen ? <RiFullscreenExitLine className="h-5 w-5" /> : <RiFullscreenLine className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Content — overflow-auto scrolls both axes, which is what makes the
          legibility floor usable: below MIN_LEGIBLE_WIDTH the page is wider than
          the screen on purpose and the reader pans across it. The inner
          `mx-auto w-fit` centers the page when it's smaller than the viewport,
          but auto margins collapse to 0 when it's larger, keeping it left-anchored
          and fully scrollable (flex `justify-center` would clip the left overflow).
          `touch-action: pan-x pan-y` leaves one-finger panning to the browser
          while the pinch handler claims two-finger gestures. */}
      <div
        ref={contentRef}
        className={`relative overflow-auto overscroll-contain ${isFullscreen ? 'flex-1' : ''}`}
        style={{
          touchAction: 'pan-x pan-y',
          ...(isFullscreen ? {} : { maxHeight: '85vh' }),
        }}
      >
        <div className="mx-auto w-fit p-2 sm:p-4 [&_canvas]:rounded-[4px] [&_canvas]:shadow-[0_2px_12px_rgba(11,18,51,0.12)]">
          {!objectUrl ? (
            <div className="flex items-center justify-center py-24">
              <RiLoader4Line className="h-7 w-7 animate-spin text-muted-foreground" />
            </div>
          ) : isImage ? (
            <img
              src={objectUrl}
              alt="Document"
              className="h-auto max-w-full rounded-lg object-contain"
              style={{ maxHeight: isFullscreen ? 'calc(100vh - 64px)' : '78vh' }}
              draggable={false}
            />
          ) : (
            <Document
              file={fileProp}
              onLoadSuccess={onDocumentLoadSuccess}
              onLoadError={() => setLoadError(true)}
              loading={
                <div className="flex items-center justify-center py-24">
                  <RiLoader4Line className="h-7 w-7 animate-spin text-muted-foreground" />
                </div>
              }
            >
              {/* Every page stacked for continuous scroll. Only pages near the
                  one being read draw a canvas; the rest hold their height so the
                  scrollbar and jumps stay true on long documents. */}
              <div className="flex flex-col items-center gap-3 sm:gap-4">
                {Array.from({ length: numPages ?? 0 }, (_, i) => i + 1).map((n) => {
                  const near = n >= page - RENDER_BEHIND && n <= page + RENDER_AHEAD
                  return (
                    <div
                      key={n}
                      ref={(node) => { pageRefs.current[n - 1] = node }}
                      data-page={n}
                      style={near ? undefined : { width: pageWidth, height: placeholderHeight(n) }}
                      className={near ? undefined : 'rounded-[4px] bg-card shadow-[0_2px_12px_rgba(11,18,51,0.08)]'}
                    >
                      {near && (
                        <Page
                          pageNumber={n}
                          width={pageWidth}
                          rotate={rotation}
                          onLoadSuccess={(p) => onPageLoadSuccess(n, p)}
                          renderTextLayer={false}
                          renderAnnotationLayer={false}
                          loading={
                            <div
                              className="flex items-center justify-center rounded-[4px] bg-card"
                              style={{ width: pageWidth, height: placeholderHeight(n) }}
                            >
                              <RiLoader4Line className="h-7 w-7 animate-spin text-muted-foreground" />
                            </div>
                          }
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            </Document>
          )}
        </div>
      </div>
    </div>
  )
}
