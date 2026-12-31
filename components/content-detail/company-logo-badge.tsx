"use client"

import { useState } from "react"
import { companyLogo } from "@/lib/jobs/company-logo"
import type { Listing } from "@/lib/feed-shelves"
import { cn } from "@/lib/utils"

/** The company's logo beside its name on a job's page. Nothing when it has none. */
export function CompanyLogoBadge({ job }: { job: Listing }) {
  const logo = companyLogo(job)
  const [failed, setFailed] = useState(false)
  if (!logo || failed) return null
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-[12px] border border-border" style={{ background: logo.tile }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={logo.src}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        // Google answers with a tiny globe when a site has no icon of its own.
        onLoad={(event) => logo.unchecked && event.currentTarget.naturalWidth < 64 && setFailed(true)}
        className={cn("max-h-[70%] w-[80%] object-contain", logo.blend && "mix-blend-multiply")}
      />
    </span>
  )
}
