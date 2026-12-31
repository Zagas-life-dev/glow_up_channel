"use client"

import { PosterSkeleton } from "@/components/feed/listing-poster"
import { PageShell } from "@/components/layout/page-shell"

/** The profile's bar, card and first shelf, at their real sizes, so nothing jumps. */
export default function ProfileSkeleton() {
  return (
    <PageShell fullWidth className="font-sans">
      <div aria-busy="true" aria-label="Loading">
        <div className="mb-2 flex h-16 items-center gap-1.5">
          <div className="h-6 w-28 animate-pulse rounded-full bg-up-fill" />
          <div className="ml-auto h-11 w-11 rounded-full bg-up-fill" />
        </div>
        <div className="mx-auto max-w-[1200px]">
          <div className="flex min-h-[392px] flex-col rounded-[28px] bg-up-lead p-[18px] lg:max-w-[400px]">
            <div className="h-[104px] w-[104px] rounded-[26px] bg-white/[0.12]" />
            <div className="mt-4 h-6 w-44 max-w-full animate-pulse rounded-full bg-white/[0.12]" />
            <div className="mt-3 h-3.5 w-56 max-w-full rounded-full bg-white/[0.08]" />
            <div className="mt-auto h-[46px] rounded-full bg-white/[0.08]" />
          </div>
          <div className="mb-5 mt-9 h-5 w-48 rounded-full bg-up-fill" />
          <div className="flex gap-3 overflow-hidden md:gap-4">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <PosterSkeleton key={i} square />
            ))}
          </div>
        </div>
      </div>
    </PageShell>
  )
}
