/** Draws a member's card as a picture (1080 x 1350) they can post. Made on the phone; nothing is uploaded. */

import { sizedImage } from "@/lib/images/cloudinary"

export type CardPicture = {
  name: string
  line: string
  image: string | null
  numbers: { n: string; label: string }[]
  level: { title: string; next: string; share: number } | null
}

const W = 1080
const H = 1350
const PAD = 84
const NAVY = "#0B1233"
const ORANGE = "#FF6A00"
const LIME = "#D6FF3F"
const WHITE = "#FBFAF7"

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    // Without this the finished picture could not be read back.
    img.crossOrigin = "anonymous"
    const timer = setTimeout(() => resolve(null), 6000)
    img.onload = () => {
      clearTimeout(timer)
      resolve(img)
    }
    img.onerror = () => {
      clearTimeout(timer)
      resolve(null)
    }
    img.src = src
  })
}

/** Words onto at most `max` lines; what does not fit ends in "…". */
export function wrapWords(text: string, max: number, fits: (line: string) => boolean): string[] {
  const lines: string[] = []
  let line = ""
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word
    if (!line || fits(next)) line = next
    else {
      lines.push(line)
      line = word
    }
  }
  if (line) lines.push(line)
  const out = lines.slice(0, max)
  const last = out.length - 1
  if (last >= 0 && (lines.length > max || !fits(out[last]))) {
    let short = out[last]
    while (short.length > 1 && !fits(`${short}…`)) short = short.slice(0, -1)
    out[last] = `${short.trimEnd()}…`
  }
  return out
}

export async function drawCardPicture(card: CardPicture): Promise<Blob> {
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("No canvas")

  const css = getComputedStyle(document.body)
  const display = `${css.getPropertyValue("--font-up-display").trim() || "sans-serif"}, sans-serif`
  const body = `${css.getPropertyValue("--font-up-body").trim() || "sans-serif"}, sans-serif`
  await Promise.allSettled([document.fonts.load(`700 80px ${display}`), document.fonts.load(`600 36px ${body}`), document.fonts.load(`700 36px ${body}`)])
  const [photo, mark] = await Promise.all([card.image ? loadImage(sizedImage(card.image, 300)) : null, loadImage("/images/brand/up-mark-navy.png")])

  const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
  }
  const tile = (cx: number, cy: number, w: number, h: number, degrees: number, fill: string) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate((degrees * Math.PI) / 180)
    box(-w / 2, -h / 2, w, h, 56, fill)
    ctx.restore()
  }
  const write = (text: string, x: number, y: number, font: string, fill: string, align: CanvasTextAlign = "left") => {
    ctx.font = font
    ctx.fillStyle = fill
    ctx.textAlign = align
    ctx.fillText(text, x, y)
  }
  const lines = (text: string, font: string, width: number, max: number) => {
    ctx.font = font
    return wrapWords(text, max, (line) => ctx.measureText(line).width <= width)
  }

  ctx.textBaseline = "alphabetic"
  box(0, 0, W, H, 0, NAVY)
  tile(730, 40, 250, 220, 7, LIME)
  tile(955, 70, 500, 360, -8, ORANGE)
  if (mark) ctx.drawImage(mark, W - PAD - 168, 78, 168, (168 * mark.height) / mark.width)

  const size = 330
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(PAD, 110, size, size, 82)
  ctx.clip()
  if (photo) {
    const scale = Math.max(size / photo.width, size / photo.height)
    ctx.drawImage(photo, PAD + (size - photo.width * scale) / 2, 110 + (size - photo.height * scale) / 2, photo.width * scale, photo.height * scale)
  } else {
    box(PAD, 110, size, size, 0, LIME)
    write(card.name.charAt(0).toUpperCase(), PAD + size / 2, 110 + size / 2 + 58, `700 160px ${display}`, NAVY, "center")
  }
  ctx.restore()

  let y = 552
  for (const line of lines(card.name, `700 76px ${display}`, W - PAD * 2, 2)) {
    write(line, PAD, y, `700 76px ${display}`, WHITE)
    y += 92
  }
  y -= 28
  for (const line of lines(card.line, `600 38px ${body}`, W - PAD * 2, 2)) {
    write(line, PAD, y, `600 38px ${body}`, "rgba(251,250,247,0.75)")
    y += 52
  }

  // From the bottom up, so a long name never pushes these off the picture.
  write("Find yours on UP", PAD, H - 96, `700 38px ${body}`, WHITE)
  write("glowupchannel.com", W - PAD, H - 96, `600 34px ${body}`, "rgba(251,250,247,0.75)", "right")
  let base = H - 210
  if (card.level) {
    box(PAD, base, W - PAD * 2, 22, 11, "rgba(255,255,255,0.17)")
    box(PAD, base, Math.max(22, (W - PAD * 2) * card.level.share), 22, 11, LIME)
    write(card.level.title, PAD, base - 28, `700 36px ${body}`, WHITE)
    write(card.level.next, W - PAD, base - 28, `600 34px ${body}`, "rgba(251,250,247,0.75)", "right")
    base -= 130
  }
  const column = (W - PAD * 2) / 3
  card.numbers.slice(0, 3).forEach(({ n, label }, i) => {
    const x = PAD + column * i
    write(n, x, base - 88, `700 84px ${display}`, LIME)
    lines(label, `600 30px ${body}`, column - 24, 2).forEach((line, k) => write(line, x, base - 38 + k * 38, `600 30px ${body}`, "rgba(251,250,247,0.75)"))
  })

  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture"))), "image/png"))
}
