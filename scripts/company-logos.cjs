#!/usr/bin/env node
/**
 * Adds company logos to the Jobs feed (components/feed/listing-picture.tsx).
 *
 *   node scripts/company-logos.cjs "Company name" ./logo.png     one logo, a file or an https link
 *   node scripts/company-logos.cjs ./list.json                   many: [["Company name", "file or link"], ...]
 *
 * Saves a small webp in public/company-logos and a line in lib/jobs/company-logos.json:
 * the file, the colour of the tile behind it, and whether it needs blending because
 * the logo came on a white box. Look at every logo before adding it: a name lookup
 * finds the wrong company surprisingly often.
 *
 * A company with no line here still gets a logo when its apply link is on its own
 * site (lib/jobs/company-logo.ts).
 */
const fs = require("fs")
const path = require("path")
const { createRequire } = require("module")

const root = path.join(__dirname, "..")
// sharp arrives with Next, so it is looked up from there rather than added as a dependency.
const sharp = createRequire(fs.realpathSync(path.join(root, "node_modules/next/package.json")))("sharp")
const OUT = path.join(root, "public/company-logos")
const MAP = path.join(root, "lib/jobs/company-logos.json")

/** Keep in step with companyKey in lib/jobs/company-logo.ts (its test checks the two agree). */
function companyKey(name) {
  return String(name)
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/&/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\b(ltd|limited|plc|inc|llc|llp|nigeria|kenya|ghana|and)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

const hex = (rgb) => "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")
const light = ([r, g, b]) => (0.299 * r + 0.587 * g + 0.114 * b) / 255

/** The logo's own colour, its brightness, and whether it is a full box of colour. */
async function read(buffer) {
  const { data, info } = await sharp(buffer).resize(80, 80, { fit: "inside" }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const at = (x, y) => [...data.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4)]
  const corners = [at(0, 0), at(info.width - 1, 0), at(0, info.height - 1), at(info.width - 1, info.height - 1)]
  const solid = corners.every((c) => c[3] > 240) && corners.every((c) => c.slice(0, 3).every((v, i) => Math.abs(v - corners[0][i]) < 14))
  let bright = 0
  let seen = 0
  const tally = new Map()
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue
    const rgb = [data[i], data[i + 1], data[i + 2]]
    bright += light(rgb)
    seen++
    const vivid = Math.max(...rgb) - Math.min(...rgb)
    if (vivid < 50) continue
    const key = rgb.map((v) => v >> 5).join()
    const entry = tally.get(key) || { n: 0, sum: [0, 0, 0] }
    entry.n++
    rgb.forEach((v, k) => (entry.sum[k] += v))
    tally.set(key, entry)
  }
  const top = [...tally.values()].sort((a, b) => b.n - a.n)[0]
  return { brand: top ? top.sum.map((v) => v / top.n) : null, bright: seen ? bright / seen : 1, box: solid ? corners[0].slice(0, 3) : null }
}

const mix = (a, b, t) => a.map((v, i) => v * t + b[i] * (1 - t))

async function add(map, name, source) {
  const input = /^https?:/.test(source) ? Buffer.from(await (await fetch(source)).arrayBuffer()) : fs.readFileSync(source)
  const png = await sharp(input, { density: 200 }).png().toBuffer()
  const trimmed = await sharp(png).trim({ threshold: 12 }).toBuffer().catch(() => png)
  const look = await read(png)
  const slug = companyKey(name).normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48)
  await sharp(trimmed).resize(320, 320, { fit: "inside", withoutEnlargement: true }).webp({ quality: 84, alphaQuality: 90 }).toFile(path.join(OUT, slug + ".webp"))
  const entry = { file: slug + ".webp" }
  const paper = mix(look.brand || [11, 18, 51], [255, 255, 255], 0.13)
  if (look.box && light(look.box) < 0.93) entry.tile = hex(look.box)
  else if (look.box) Object.assign(entry, { tile: hex(paper), blend: true })
  // A white logo needs a dark tile: the brand's own colour when it has one, else UP's navy.
  else if (look.bright > 0.8) entry.tile = "#0b1233"
  else entry.tile = hex(paper)
  map[companyKey(name)] = entry
}

async function main() {
  const [first, second] = process.argv.slice(2)
  if (!first) return console.log("Usage: node scripts/company-logos.cjs \"Company name\" <file or link>   |   <list.json>")
  fs.mkdirSync(OUT, { recursive: true })
  fs.mkdirSync(path.dirname(MAP), { recursive: true })
  const map = fs.existsSync(MAP) ? JSON.parse(fs.readFileSync(MAP, "utf8")) : {}
  const list = second ? [[first, second]] : JSON.parse(fs.readFileSync(first, "utf8"))
  for (const [name, source] of list) await add(map, name, source).catch((e) => console.log("Skipped", name, "-", e.message))
  const sorted = Object.fromEntries(Object.entries(map).sort(([a], [b]) => a.localeCompare(b)))
  fs.writeFileSync(MAP, JSON.stringify(sorted, null, 1) + "\n")
  console.log(list.length, "read,", Object.keys(sorted).length, "companies in the list")
}

module.exports = { companyKey }
if (require.main === module) main()
