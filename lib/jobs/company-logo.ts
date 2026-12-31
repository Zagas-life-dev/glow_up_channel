/**
 * The logo for a job's company, so a job can be a picture like every other listing.
 *
 * First UP's own list (company-logos.json, each one checked by eye and added with
 * scripts/company-logos.cjs). A company that is not in it yet gets the icon of its own
 * website, worked out from the apply link or email, so a new company needs nobody.
 */

import LOGOS from "./company-logos.json"

export type CompanyLogo = {
  src: string
  /** Colour of the tile behind it. */
  tile: string
  /** The file is a logo on a white box: blend the box into the tile. */
  blend: boolean
  /** Straight from the company's site: too small means there was no real icon. */
  unchecked?: boolean
}

const LIST = LOGOS as Record<string, { file: string; tile: string; blend?: boolean }>

/** "Unilever Nigeria PLC" and "Unilever" are one company. Keep in step with scripts/company-logos.cjs. */
export function companyKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/&/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\b(ltd|limited|plc|inc|llc|llp|nigeria|kenya|ghana|and)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/** Mail, forms, job boards and social sites: their icon says nothing about the company. */
const SHARED_SITES =
  /(^|\.)(gmail|yahoo|outlook|hotmail|icloud|ymail|proton|protonmail|google|forms|linkedin|myjobmag|jobberman|naija|smartrecruiters|breezy|greenhouse|ashbyhq|workable|zohorecruit|zohopublic|zoho|myworkdayjobs|myworkdaysite|workday|oraclecloud|taleo|csod|applytojob|hirehive|seamlesshiring|dover|recruitee|lever|bamboohr|icims|ultipro|tally|typeform|microsoft|office|notion|wa|whatsapp|bit|tinyurl|grnh|facebook|instagram|x|twitter|jobsboard|testamy|pinpointhq|sapsf|successfactors|careers-page|telegram|t|calendly|airtable|jotform|surveymonkey|canva|fillout|remoting|join|personio|teamtailor|indeed|glassdoor|glowupchannel|cloud)\.[a-z.]{2,8}$/i

/** The company's own site, from where it takes applications, or null when that is someone else's. */
export function companySite(job: Record<string, unknown>): string | null {
  for (const link of [job.url, job.applicationLink, job.externalUrl]) {
    if (typeof link !== "string" || !link) continue
    let host = ""
    try {
      if (link.startsWith("mailto:")) host = link.slice(7).split("?")[0].split("@")[1] ?? ""
      else {
        const url = new URL(link)
        host = url.hostname === "mail.google.com" ? (url.searchParams.get("to") ?? "").split("@")[1] ?? "" : url.hostname
      }
    } catch {
      continue
    }
    host = host.toLowerCase().trim()
    const parts = host.split(".")
    // careers.example.com belongs to example.com; example.co.ke keeps all three parts.
    const twoPart = /^(co|com|org|gov|go|ac|or|edu|net|ne)$/.test(parts[parts.length - 2] ?? "") && parts[parts.length - 1].length === 2
    const site = parts.slice(twoPart ? -3 : -2).join(".")
    if (site.includes(".") && !SHARED_SITES.test(site) && !SHARED_SITES.test(host)) return site
  }
  return null
}

export function companyLogo(job: Record<string, unknown>): CompanyLogo | null {
  const known = typeof job.company === "string" ? LIST[companyKey(job.company)] : undefined
  if (known) return { src: `/company-logos/${known.file}`, tile: known.tile, blend: Boolean(known.blend) }
  const site = companySite(job)
  if (!site) return null
  return {
    src: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(site)}&sz=256`,
    tile: "#eceef4",
    blend: true,
    unchecked: true,
  }
}
