"use client"

/** Sends page views, page speed, scroll depth and active time (lib/traffic.ts). Mounted once, in the root layout. */

import { usePathname } from "next/navigation"
import { useReportWebVitals } from "next/web-vitals"
import { useEffect } from "react"

import { flushTraffic, noteActivity, recordWebVital, reportPage, resumePage, sendPerf, trackPageView } from "@/lib/traffic"

export function TrafficBeacon() {
  const pathname = usePathname()

  useReportWebVitals((metric) => recordWebVital(metric.name, metric.value))

  useEffect(() => {
    if (pathname) trackPageView(pathname)
  }, [pathname])

  useEffect(() => {
    const report = () => {
      reportPage()
      sendPerf()
      flushTraffic(true)
    }
    const leave = () => (document.visibilityState === "hidden" ? report() : resumePage())
    // Leaving for another site or a full page load: the tab can still read as
    // visible here, so report regardless.
    const unload = () => report()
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
    return () => {
      clearTimeout(t)
      for (const name of inputs) window.removeEventListener(name, active)
      document.removeEventListener("visibilitychange", leave)
      window.removeEventListener("pagehide", unload)
    }
  }, [])

  return null
}
