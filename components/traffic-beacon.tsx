"use client"

/**
 * Sends page views, page speed, scroll depth, active time, links out and returns
 * from them, taps, dead clicks and rage clicks (lib/traffic.ts). Mounted once, in the root layout.
 */

import { usePathname } from "next/navigation"
import { useReportWebVitals } from "next/web-vitals"
import { useEffect } from "react"

import {
  flushTraffic,
  handleOutboundClick,
  handleTap,
  noteActivity,
  noteHidden,
  noteReturn,
  observePageLcp,
  recordWebVital,
  reportEmailClick,
  reportPage,
  resumePage,
  sendPerf,
  trackPageView,
} from "@/lib/traffic"

export function TrafficBeacon() {
  const pathname = usePathname()

  useReportWebVitals((metric) => recordWebVital(metric.name, metric.value, metric.entries))

  // Before the first LCP report lands, so a pop-up never counts as the page's main content.
  useEffect(() => observePageLcp(), [])

  useEffect(() => {
    if (pathname) trackPageView(pathname)
  }, [pathname])

  // After trackPageView, which reads where the visitor came from off the same address.
  useEffect(() => reportEmailClick(), [])

  useEffect(() => {
    const report = () => {
      reportPage()
      sendPerf()
      flushTraffic(true)
    }
    const leave = () => {
      if (document.visibilityState === "hidden") {
        noteHidden()
        report()
      } else {
        resumePage()
        noteReturn("tab")
      }
    }
    // Leaving for another site or a full page load: the tab can still read as
    // visible here, so report regardless.
    const unload = () => {
      noteHidden()
      report()
    }
    // Scroll depth and active time (#23, #25): any input keeps the clock running.
    let last = 0
    const active = () => {
      const now = Date.now()
      if (now - last < 1000) return
      last = now
      noteActivity(now)
    }
    const t = setTimeout(sendPerf, 15000)
    const inputs = ["scroll", "pointerdown", "keydown", "touchstart", "mousemove", "wheel"] as const
    for (const name of inputs) window.addEventListener(name, active, { passive: true })
    document.addEventListener("visibilitychange", leave)
    window.addEventListener("pagehide", unload)
    // Links off the site (#28, #30), in the capture phase so a handler that
    // stops the click cannot hide it; middle clicks arrive as auxclick.
    document.addEventListener("click", handleOutboundClick, true)
    document.addEventListener("auxclick", handleOutboundClick, true)
    // Taps, dead clicks and rage clicks (#32-34).
    const tap = (e: MouseEvent) => handleTap(e)
    document.addEventListener("click", tap, true)
    return () => {
      document.removeEventListener("click", tap, true)
      document.removeEventListener("click", handleOutboundClick, true)
      document.removeEventListener("auxclick", handleOutboundClick, true)
      clearTimeout(t)
      for (const name of inputs) window.removeEventListener(name, active)
      document.removeEventListener("visibilitychange", leave)
      window.removeEventListener("pagehide", unload)
    }
  }, [])

  return null
}
