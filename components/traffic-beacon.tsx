"use client"

/** Sends page views and page speed (lib/traffic.ts). Mounted once, in the root layout. */

import { usePathname } from "next/navigation"
import { useReportWebVitals } from "next/web-vitals"
import { useEffect } from "react"

import { flushTraffic, recordWebVital, sendPerf, trackPageView } from "@/lib/traffic"

export function TrafficBeacon() {
  const pathname = usePathname()

  useReportWebVitals((metric) => recordWebVital(metric.name, metric.value))

  useEffect(() => {
    if (pathname) trackPageView(pathname)
  }, [pathname])

  useEffect(() => {
    const leave = () => {
      if (document.visibilityState === "hidden") {
        sendPerf()
        flushTraffic()
      }
    }
    const t = setTimeout(sendPerf, 15000)
    document.addEventListener("visibilitychange", leave)
    window.addEventListener("pagehide", leave)
    return () => {
      clearTimeout(t)
      document.removeEventListener("visibilitychange", leave)
      window.removeEventListener("pagehide", leave)
    }
  }, [])

  return null
}
