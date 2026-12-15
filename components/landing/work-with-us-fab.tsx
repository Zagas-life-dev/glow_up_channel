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
 * It reads `--ink` / `--accent` from the landing page's brand variables, so it
 * must render inside that page's root.
 */

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight, Handshake } from "lucide-react"

import { cn } from "@/lib/utils"

const HIDE_OVER = "[data-wwu-fab-hide]"
const COMPETING_PROMPTS = [
  '[role="region"][aria-label="Cookie notice"]',
  '[role="region"][aria-label="Quick question"]',
  '[role="dialog"]',
  '[role="alertdialog"]',
].join(", ")

export default function WorkWithUsFab() {
  const [overHidden, setOverHidden] = useState(true)
  const [promptOpen, setPromptOpen] = useState(false)

  // Hidden while any marked section is on screen.
  useEffect(() => {
    const targets = Array.from(document.querySelectorAll(HIDE_OVER))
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
  }, [])

  // Hidden while another bottom-corner prompt is up.
  useEffect(() => {
    const check = () => setPromptOpen(!!document.querySelector(COMPETING_PROMPTS))
    check()
    const mo = new MutationObserver(check)
    mo.observe(document.body, { childList: true, subtree: true })
    return () => mo.disconnect()
  }, [])

  const hidden = overHidden || promptOpen

  return (
    <Link
      href="/work-with-us"
      aria-hidden={hidden}
      tabIndex={hidden ? -1 : undefined}
      aria-label="Work with us: list your opportunity, event, job or resource"
      className={cn(
        "group fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-4 z-[45] flex max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-full bg-[var(--accent)] py-2 pl-2 pr-3.5 text-[var(--ink)] shadow-[0_10px_30px_-8px_rgba(11,18,51,0.45)] ring-2 ring-[var(--ink)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-[0_14px_34px_-8px_rgba(11,18,51,0.55)] focus-visible:outline-none focus-visible:ring-4 motion-reduce:transition-none lg:bottom-6 lg:right-6 lg:gap-3.5 lg:py-3 lg:pl-3 lg:pr-5",
        hidden ? "pointer-events-none translate-y-4 opacity-0" : "translate-y-0 opacity-100",
      )}
    >
      <span
        aria-hidden
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-[var(--accent)] lg:h-11 lg:w-11"
      >
        <Handshake className="h-4 w-4 lg:h-5 lg:w-5" strokeWidth={2.25} />
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="font-up-display flex items-center gap-1.5 text-[14px] font-extrabold lg:text-[16px]">
          Work with us
          <ArrowRight
            aria-hidden
            className="h-3.5 w-3.5 lg:h-4 lg:w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none"
            strokeWidth={2.5}
          />
        </span>
        <span className="text-[11px] font-semibold text-[var(--ink-75)] lg:text-[13px]">
          List your opportunity, event, job or resource
        </span>
      </span>
    </Link>
  )
}
