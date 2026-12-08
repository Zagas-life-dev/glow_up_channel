"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { Loader2, Minus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"

/**
 * Pick the part of a photo that shows: drag to move, slider (or +/-) to zoom,
 * inside a frame at the output's shape (16:9 for promotion heroes). Returns a
 * new JPEG at exactly `width` x `height`, so the server's own "cover" crop has
 * nothing left to cut and what you framed is what readers see.
 */
export function ImageCropDialog({
  file,
  width = 1920,
  height = 1080,
  title = "Choose what shows",
  onCancel,
  onDone,
}: {
  file: File | null
  width?: number
  height?: number
  title?: string
  onCancel: () => void
  onDone: (cropped: File) => void
}) {
  // A callback ref (state), not useRef: the frame lives in the dialog portal and
  // mounts after this component, so an effect keyed on `src` read it as missing
  // and the width stayed 0. With 0 the photo rendered at full size (spilling past
  // the screen) and zoom did nothing.
  const [frameEl, setFrameEl] = useState<HTMLDivElement | null>(null)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const [src, setSrc] = useState<string | null>(null)
  const [frameW, setFrameW] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null)

  const aspect = width / height
  const frameH = frameW / aspect

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setSrc(url)
    setZoom(1)
    setNatural(null)
    return () => URL.revokeObjectURL(url)
  }, [file])

  // The frame's width depends on the dialog, measured once it is on screen.
  useEffect(() => {
    if (!frameEl) return
    const ro = new ResizeObserver(() => setFrameW(frameEl.clientWidth))
    ro.observe(frameEl)
    setFrameW(frameEl.clientWidth)
    return () => ro.disconnect()
  }, [frameEl])

  const scale = natural && frameW ? Math.max(frameW / natural.w, frameH / natural.h) * zoom : 1
  const dw = natural ? natural.w * scale : 0
  const dh = natural ? natural.h * scale : 0

  const clamp = useCallback(
    (x: number, y: number) => ({
      x: Math.min(0, Math.max(frameW - dw, x)),
      y: Math.min(0, Math.max(frameH - dh, y)),
    }),
    [frameW, frameH, dw, dh],
  )

  // Centre on load; keep the same centre point when zooming or resizing.
  const prev = useRef<{ dw: number; dh: number } | null>(null)
  useEffect(() => {
    if (!natural || !frameW) return
    // Read before overwriting: the updater runs later, after prev.current moves on.
    const before = prev.current
    setPos((p) => {
      if (!before || !before.dw) return clamp((frameW - dw) / 2, (frameH - dh) / 2)
      const cx = (frameW / 2 - p.x) / before.dw
      const cy = (frameH / 2 - p.y) / before.dh
      return clamp(frameW / 2 - cx * dw, frameH / 2 - cy * dh)
    })
    prev.current = { dw, dh }
  }, [natural, frameW, frameH, dw, dh, clamp])

  useEffect(() => {
    prev.current = null
  }, [src])

  const onPointerDown = (e: React.PointerEvent) => {
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y }
    setDragging(true)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    setPos(clamp(d.x + e.clientX - d.px, d.y + e.clientY - d.py))
  }
  const onPointerUp = () => {
    drag.current = null
    setDragging(false)
  }

  const save = async () => {
    const img = imgRef.current
    if (!img || !natural || !file) return
    setBusy(true)
    try {
      const canvas = document.createElement("canvas")
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext("2d")
      if (!ctx) throw new Error("no canvas")
      ctx.fillStyle = "#ffffff"
      ctx.fillRect(0, 0, width, height)
      ctx.drawImage(img, -pos.x / scale, -pos.y / scale, frameW / scale, frameH / scale, 0, 0, width, height)
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.9))
      if (!blob) throw new Error("no blob")
      const name = file.name.replace(/\.[^.]+$/, "") + "-cropped.jpg"
      onDone(new File([blob], name, { type: "image/jpeg" }))
    } catch {
      // A canvas that cannot export (very rare) falls back to the original file.
      onDone(file)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={!!file} onOpenChange={(open) => !open && !busy && onCancel()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-[640px] overflow-hidden">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>Drag to move the photo. Zoom to get closer.</DialogDescription>

        <div
          ref={setFrameEl}
          className="relative w-full touch-none select-none overflow-hidden rounded-lg bg-up-fill ring-1 ring-border"
          style={{ aspectRatio: `${width} / ${height}`, cursor: dragging ? "grabbing" : "grab" }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {src && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              ref={imgRef}
              src={src}
              alt=""
              draggable={false}
              onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              className="pointer-events-none absolute left-0 top-0 max-w-none"
              style={{ width: dw || undefined, height: dh || undefined, transform: `translate(${pos.x}px, ${pos.y}px)`, opacity: natural && frameW ? 1 : 0 }}
            />
          )}
          {/* Rule-of-thirds guide. */}
          <div aria-hidden className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
            {Array.from({ length: 9 }).map((_, i) => (
              <span key={i} className="border border-white/25" />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button type="button" aria-label="Zoom out" className="text-muted-foreground" onClick={() => setZoom((z) => Math.max(1, +(z - 0.2).toFixed(2)))}>
            <Minus className="h-4 w-4" />
          </button>
          <input
            type="range"
            min={1}
            max={4}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(parseFloat(e.target.value))}
            className="flex-1 accent-[#FF6A00]"
            aria-label="Zoom"
          />
          <button type="button" aria-label="Zoom in" className="text-muted-foreground" onClick={() => setZoom((z) => Math.min(4, +(z + 0.2).toFixed(2)))}>
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" disabled={busy || !natural} onClick={save}>
            {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
            Use this
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
