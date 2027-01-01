"use client"

/**
 * The floating "Work with us" button on the signed-out landing page.
 *
 * A clearly labelled pill, pinned bottom-right, that tells organizations they
 * can list an opportunity, event, job or resource and takes them to
 * `/work-with-us`. It stays out of the way where it would repeat or cover
 * something:
 *  - over any section marked `data-wwu-fab-hide` (the hero, the Bridge section
 *    and the closing CTA already carry their own Work With Us buttons, and the
 *    footer links there too);
 *  - while another bottom-corner prompt is up (cookie notice, quick-question
 *    survey, install banner, any open dialog), so the two never stack.
 *
 * While the page scrolls down it shrinks to its round handshake icon, and opens
 * back up when scrolling stops or turns upward, so it rarely covers what is
 * being read.
 *
 * Used on the landing page and on the signed-in home feed (every tab). It sets
 * its own brand colours, so it reads the same in light and dark mode. On the
 * feed (`placement="app"`) it sits above the mobile bottom tab bar; the feed has
 * no `data-wwu-fab-hide` sections, so there it is always shown.
 */

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, Handshake } from "lucide-react"

import type { CSSProperties } from "react"

import { cn } from "@/lib/utils"
import { WORK_WITH_US_BUTTON_LINES } from "@/lib/work-with-us-media"

// The landing palette's ink and accent (components/landing/landing-page.tsx).
const BRAND: CSSProperties = {
  ["--wwu-ink" as string]: "#0B1233",
  ["--wwu-accent" as string]: "#FF6A00",
  ["--wwu-ink-75" as string]: "rgba(11,18,51,.75)",
}

const HIDE_OVER = "[data-wwu-fab-hide]"
const COMPETING_PROMPTS = [
  '[role="region"][aria-label="Cookie notice"]',
  '[role="region"][aria-label="Quick question"]',
  '[role="dialog"]',
  '[role="alertdialog"]',
].join(", ")

export default function WorkWithUsFab({ placement = "landing" }: { placement?: "landing" | "app" }) {
  const [overHidden, setOverHidden] = useState(true)
  const [promptOpen, setPromptOpen] = useState(false)

  // Hidden while any marked section is on screen.
  useEffect(() => {
    // In the app there is nothing to make way for, whatever else is in the DOM.
    const targets = placement === "app" ? [] : Array.from(document.querySelectorAll(HIDE_OVER))
    if (!targets.length || typeof IntersectionObserver === "undefined") {
      setOverHidden(false)
      return
    }
    const visible = new Set<Element>()
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target)
          else visible.delete(entry.target)
        }
        setOverHidden(visible.size > 0)
      },
      // Ignore a sliver at the edges so the button is back as soon as a hiding
      // section has mostly scrolled off.
      { rootMargin: "-15% 0px -15% 0px" },
    )
    targets.forEach((t) => io.observe(t))
    return () => io.disconnect()
  }, [placement])

  // Hidden while another bottom-corner prompt is up.
  useEffect(() => {
    const check = () => setPromptOpen(!!document.querySelector(COMPETING_PROMPTS))
    check()
    const mo = new MutationObserver(check)
    mo.observe(document.body, { childList: true, subtree: true })
    return () => mo.disconnect()
  }, [])

  // Shrunk to the icon while scrolling down; open again once still or scrolling up.
  const [shrunk, setShrunk] = useState(false)
  useEffect(() => {
    let lastY = window.scrollY
    let idle: ReturnType<typeof setTimeout> | undefined
    const onScroll = () => {
      const y = window.scrollY
      if (y > lastY + 4 && y > 80) setShrunk(true)
      else if (y < lastY - 4) setShrunk(false)
      lastY = y
      clearTimeout(idle)
      idle = setTimeout(() => setShrunk(false), 900)
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      clearTimeout(idle)
    }
  }, [])

  // A random line per visit, picked after hydration so the server HTML (line 0) matches.
  const [lineIdx, setLineIdx] = useState(0)
  useEffect(() => {
    setLineIdx(Math.floor(Math.random() * WORK_WITH_US_BUTTON_LINES.length))
  }, [])
  const line = WORK_WITH_US_BUTTON_LINES[lineIdx]

  const hidden = overHidden || promptOpen

  return (
    <Link
      href="/work-with-us"
      aria-hidden={hidden}
      tabIndex={hidden ? -1 : undefined}
      style={BRAND}
      aria-label={`${line.label}: ${line.sub}`}
      className={cn(
        "stays-put group fixed right-4 z-[45] flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full bg-[var(--wwu-accent)] py-1.5 pl-1.5 text-[var(--wwu-ink)] shadow-[0_10px_30px_-8px_rgba(11,18,51,0.45)] ring-2 ring-[var(--wwu-ink)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-8px_rgba(11,18,51,0.55)] focus-visible:outline-none focus-visible:ring-4 motion-reduce:transition-none sm:gap-2.5 sm:py-2 sm:pl-2 lg:bottom-6 lg:right-6 lg:gap-3.5 lg:py-3 lg:pl-3",
        // Above the bottom tab bar on mobile in the app; it is hidden from lg up.
        placement === "app"
          ? "bottom-[calc(4.75rem+env(safe-area-inset-bottom))]"
          : "bottom-[calc(1rem+env(safe-area-inset-bottom))]",
        shrunk ? "gap-0 pr-1.5 sm:gap-0 sm:pr-2 lg:gap-0 lg:pr-3" : "pr-3.5 lg:pr-5",
        hidden ? "pointer-events-none translate-y-4 opacity-0" : "translate-y-0 opacity-100",
      )}
    >
      <span
        aria-hidden
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--wwu-ink)] text-[var(--wwu-accent)] sm:h-8 sm:w-8 lg:h-11 lg:w-11"
      >
        <Handshake className="h-3.5 w-3.5 sm:h-4 sm:w-4 lg:h-5 lg:w-5" strokeWidth={2.25} />
      </span>
      <span
        className={cn(
          "flex min-w-0 flex-col overflow-hidden whitespace-nowrap leading-tight transition-[max-width,opacity] duration-300 ease-out motion-reduce:transition-none",
          shrunk ? "max-w-0 opacity-0" : "max-w-[24rem] opacity-100",
        )}
      >
        <span className="font-up-display flex items-center gap-1.5 text-[13px] font-extrabold sm:text-[14px] lg:text-[16px]">
          {line.label}
          <ArrowRight
            aria-hidden
            className="h-3.5 w-3.5 lg:h-4 lg:w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
            strokeWidth={2.5}
          />
        </span>
        {/* Phones get the one-line pill; the full line is in the aria-label. */}
        <span className="hidden text-[11px] font-semibold sm:block text-[var(--wwu-ink-75)] lg:text-[13px]">
          {line.sub}
        </span>
      </span>
    </Link>
  )
}
