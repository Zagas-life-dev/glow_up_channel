"use client"

/**
 * The in-app notification sound: a short, soft two-note chime made with the Web
 * Audio API (no file to download). Plays when the bell's unread count goes up
 * while UP is open in the front tab.
 *
 * Browsers only allow sound after the reader has tapped or typed on the page,
 * so the audio context is unlocked on the first gesture; before that the chime
 * is skipped silently. Readers can switch it off (localStorage, this device).
 */

const MUTE_KEY = "up-notification-sound-off"
/** Two chimes inside this window are one (several notifications in one poll). */
const MIN_GAP_MS = 4000

let ctx: AudioContext | null = null
let lastPlayed = 0
let unlockBound = false

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null
  if (ctx) return ctx
  const Ctor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  try {
    ctx = new Ctor()
  } catch {
    ctx = null
  }
  return ctx
}

/** Unlock audio on the first tap/keypress, so later chimes are allowed. */
export function bindNotificationSoundUnlock(): void {
  if (unlockBound || typeof window === "undefined") return
  unlockBound = true
  const unlock = () => {
    const c = audioContext()
    if (c && c.state === "suspended") void c.resume().catch(() => {})
    window.removeEventListener("pointerdown", unlock)
    window.removeEventListener("keydown", unlock)
  }
  window.addEventListener("pointerdown", unlock, { passive: true })
  window.addEventListener("keydown", unlock)
}

export function isNotificationSoundOn(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) !== "1"
  } catch {
    return true
  }
}

export function setNotificationSoundOn(on: boolean): void {
  try {
    if (on) localStorage.removeItem(MUTE_KEY)
    else localStorage.setItem(MUTE_KEY, "1")
  } catch {
    /* storage blocked */
  }
}

/** One soft note: sine with a quick attack and a gentle tail. */
function note(c: AudioContext, freq: number, start: number, length: number, peak: number) {
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = "sine"
  osc.frequency.setValueAtTime(freq, start)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
  osc.connect(gain).connect(c.destination)
  osc.start(start)
  osc.stop(start + length + 0.02)
}

/** The chime. Pass force to play even when muted (the Settings preview). */
export function playNotificationSound(force = false): void {
  if (!force && !isNotificationSoundOn()) return
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return
  const now = Date.now()
  if (!force && now - lastPlayed < MIN_GAP_MS) return
  const c = audioContext()
  if (!c) return
  const play = () => {
    lastPlayed = Date.now()
    const t = c.currentTime + 0.01
    note(c, 880, t, 0.22, 0.12) // A5
    note(c, 1318.5, t + 0.11, 0.38, 0.1) // E6
  }
  if (c.state === "suspended") c.resume().then(play).catch(() => {})
  else play()
}
