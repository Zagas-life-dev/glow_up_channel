"use client"

import { useEffect, useRef } from "react"
import { useSeason } from "./season-context"

/**
 * The moving layer of a seasonal theme, drawn on one fixed canvas that never
 * takes a click: soft snow at Christmas, a few pastel eggs tumbling at Easter.
 *
 * Kept light on purpose — a few dozen particles, paused while the tab is
 * hidden, skipped entirely under reduced motion or when the reader turns it
 * off (see SeasonProvider). Halloween gets a handful of bats flapping across;
 * Eid gold stars, Valentine's rising hearts, Workers' Day confetti.
 */

type Particle = {
  x: number
  y: number
  r: number
  vy: number
  drift: number
  phase: number
  rot: number
  vr: number
  color: string
  alpha: number
}

const EGG_COLORS = ["#FFB4C8", "#B8E1FF", "#D6FF3F", "#FFD98A", "#C9B8FF", "#FF9F5A"]
const STAR_COLORS = ["#E8B931", "#FFE08A", "#FFF6D6"]
const HEART_COLORS = ["#E11D48", "#FB7185", "#F9A8D4"]
const CONFETTI_COLORS = ["#FF6A00", "#FACC15", "#22C55E", "#0B1233"]
const GLITTER_COLORS = ["#F5C04A", "#FFE08A", "#D7DCE6", "#FFFFFF"]

export default function SeasonalEffects() {
  const { season, effectsOn } = useSeason()
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!effectsOn || !season) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return

    let width = 0
    let height = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()

    const isSnow = season === "christmas"
    const isBats = season === "halloween"
    // Eid: gold stars drifting down. Valentine's: hearts floating up.
    // Workers' Day: confetti. Easter: painted eggs.
    const isStars = season === "eid"
    const isHearts = season === "valentines"
    // New Year: gold/silver glitter falling, plus fireworks bursting overhead.
    const isNewYear = season === "newyear"
    const isConfetti = season === "workers" || isNewYear
    const small = width < 768
    const count = isSnow
      ? small ? 36 : 70
      : isBats
        ? small ? 5 : 9
        : isStars
          ? small ? 18 : 30
          : isHearts
            ? small ? 12 : 20
            : isConfetti
              ? isNewYear ? (small ? 20 : 34) : small ? 24 : 44
              : small ? 9 : 16
    const palette = isStars ? STAR_COLORS : isHearts ? HEART_COLORS : isNewYear ? GLITTER_COLORS : isConfetti ? CONFETTI_COLORS : EGG_COLORS

    // Fireworks (New Year): a burst every ~2.4s somewhere in the top third;
    // sparks fly out, slow under drag, fall under gravity and fade.
    type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string }
    let sparks: Spark[] = []
    let nextBurst = 0.6
    const burst = () => {
      const cx = rand(width * 0.15, width * 0.85)
      const cy = rand(height * 0.08, height * 0.35)
      const color = GLITTER_COLORS[Math.floor(Math.random() * GLITTER_COLORS.length)]
      const n = small ? 22 : 30
      for (let i = 0; i < n; i++) {
        const a = (Math.PI * 2 * i) / n + rand(-0.08, 0.08)
        const v = rand(70, 140)
        sparks.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, color })
      }
    }
    const rand = (a: number, b: number) => a + Math.random() * (b - a)

    const make = (anywhere: boolean): Particle => ({
      x: rand(0, width),
      // Hearts rise from below; everything else falls from above.
      y: isHearts
        ? anywhere ? rand(0, height * 2) : rand(height + 10, height + 60)
        : anywhere ? rand(-height, height) : rand(-60, -10),
      r: isSnow ? rand(1.2, 3.6) : isStars ? rand(3, 6) : isConfetti ? rand(3, 6) : isHearts ? rand(6, 11) : rand(6, 10),
      vy: isSnow ? rand(18, 48) : isHearts ? -rand(22, 42) : isStars ? rand(10, 24) : isConfetti ? rand(40, 80) : rand(22, 40),
      drift: isSnow ? rand(10, 30) : rand(14, 26),
      phase: rand(0, Math.PI * 2),
      rot: rand(-0.6, 0.6),
      vr: isSnow ? 0 : isConfetti ? rand(-4, 4) : rand(-0.6, 0.6),
      color: isSnow ? "" : palette[Math.floor(Math.random() * palette.length)],
      alpha: isSnow ? rand(0.45, 0.95) : rand(0.55, 0.85),
    })
    // Bats fly sideways across the screen instead of falling.
    const makeBat = (anywhere: boolean): Particle => ({
      x: anywhere ? rand(-40, width) : rand(-80, -30),
      y: rand(height * 0.05, height * 0.6),
      r: rand(7, 12),
      vy: rand(40, 80), // horizontal speed for bats
      drift: rand(8, 18),
      phase: rand(0, Math.PI * 2),
      rot: 0,
      vr: rand(9, 13), // wing-flap speed
      color: "",
      alpha: rand(0.55, 0.85),
    })
    const particles = Array.from({ length: count }, () => (isBats ? makeBat(true) : make(true)))

    const drawBat = (p: Particle, ink: string) => {
      const flap = Math.sin(p.phase * p.vr) * 0.6
      const r = p.r
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.globalAlpha = p.alpha
      ctx.fillStyle = ink
      for (const side of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.quadraticCurveTo(side * r * 0.6, -r * (0.6 + flap), side * r * 1.6, -r * flap)
        ctx.quadraticCurveTo(side * r * 1.1, r * 0.1, side * r * 0.9, r * 0.35)
        ctx.quadraticCurveTo(side * r * 0.5, r * 0.05, 0, r * 0.35)
        ctx.closePath()
        ctx.fill()
      }
      ctx.beginPath()
      ctx.ellipse(0, r * 0.1, r * 0.28, r * 0.42, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    const drawStar = (p: Particle) => {
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      // Twinkle as it drifts.
      ctx.globalAlpha = p.alpha * (0.6 + 0.4 * Math.sin(p.phase * 3))
      ctx.fillStyle = p.color
      ctx.beginPath()
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? p.r : p.r * 0.45
        const a = (Math.PI / 5) * i - Math.PI / 2
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      }
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }

    const drawHeart = (p: Particle) => {
      const r = p.r
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot * 0.5)
      ctx.globalAlpha = p.alpha
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.moveTo(0, r * 0.9)
      ctx.bezierCurveTo(-r * 1.4, -r * 0.1, -r * 0.6, -r * 1.2, 0, -r * 0.45)
      ctx.bezierCurveTo(r * 0.6, -r * 1.2, r * 1.4, -r * 0.1, 0, r * 0.9)
      ctx.fill()
      ctx.restore()
    }

    const drawConfetti = (p: Particle) => {
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      ctx.globalAlpha = p.alpha
      ctx.fillStyle = p.color
      // Flip as it falls: the width breathes with the rotation phase.
      ctx.fillRect(-p.r, -p.r * 0.45 * Math.abs(Math.cos(p.phase * 4)), p.r * 2, p.r * 0.9 * Math.max(0.15, Math.abs(Math.cos(p.phase * 4))))
      ctx.restore()
    }

    const drawEgg = (p: Particle) => {
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      ctx.globalAlpha = p.alpha
      ctx.beginPath()
      // Egg: a narrower top than bottom.
      ctx.ellipse(0, 0, p.r * 0.78, p.r, 0, Math.PI, 0)
      ctx.ellipse(0, 0, p.r * 0.78, p.r * 0.72, 0, 0, Math.PI)
      ctx.fillStyle = p.color
      ctx.fill()
      // One zigzag band, the way painted eggs look.
      ctx.beginPath()
      const w = p.r * 0.78
      ctx.moveTo(-w, 0)
      for (let i = 0; i <= 6; i++) ctx.lineTo(-w + (i * 2 * w) / 6, i % 2 ? -p.r * 0.18 : p.r * 0.06)
      ctx.strokeStyle = "rgba(255,255,255,0.85)"
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.restore()
    }

    let last = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      ctx.clearRect(0, 0, width, height)
      const dark = document.documentElement.classList.contains("dark")
      // Pure white vanishes on the cream page, so light mode snow is a pale navy-blue.
      const snow = dark ? "255,255,255" : "150,168,205"

      // Bats: navy on the cream page, soft orange on dark.
      const batInk = dark ? "#FF8A3D" : "#0B1233"

      if (isNewYear) {
        nextBurst -= dt
        if (nextBurst <= 0) {
          burst()
          nextBurst = rand(1.8, 3)
        }
        for (const sp of sparks) {
          sp.vx *= 1 - 1.6 * dt
          sp.vy = sp.vy * (1 - 1.6 * dt) + 60 * dt
          sp.x += sp.vx * dt
          sp.y += sp.vy * dt
          sp.life -= dt / 1.5
          if (sp.life <= 0) continue
          ctx.globalAlpha = Math.max(0, sp.life)
          ctx.fillStyle = sp.color
          ctx.beginPath()
          ctx.arc(sp.x, sp.y, 1.8, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.globalAlpha = 1
        sparks = sparks.filter((sp) => sp.life > 0)
      }

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]
        if (isBats) {
          p.phase += dt
          p.x += p.vy * dt
          p.y += Math.sin(p.phase * 1.3) * p.drift * dt
          if (p.x - p.r * 2 > width) particles[i] = makeBat(false)
          drawBat(p, batInk)
          continue
        }
        p.phase += dt
        p.y += p.vy * dt
        p.x += Math.sin(p.phase) * p.drift * dt
        p.rot += p.vr * dt
        if (isHearts ? p.y + p.r < -20 : p.y - p.r > height) particles[i] = make(false)

        if (isSnow) {
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(${snow},${p.alpha})`
          ctx.fill()
        } else if (isStars) {
          drawStar(p)
        } else if (isHearts) {
          drawHeart(p)
        } else if (isConfetti) {
          drawConfetti(p)
        } else {
          drawEgg(p)
        }
      }
      raf = requestAnimationFrame(tick)
    }

    const onVisibility = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) {
        last = performance.now()
        raf = requestAnimationFrame(tick)
      }
    }

    raf = requestAnimationFrame(tick)
    window.addEventListener("resize", resize)
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("resize", resize)
      document.removeEventListener("visibilitychange", onVisibility)
      ctx.clearRect(0, 0, width, height)
    }
  }, [season, effectsOn])

  if (!effectsOn || !season) return null
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="seasonal-effects"
      className="pointer-events-none fixed inset-0 z-[35]"
    />
  )
}
