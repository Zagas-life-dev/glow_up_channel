"use client"

/** More listings of the same kind, as pictures with their counts, at the end of a listing page. */

import { useSyncExternalStore } from "react"
import { ListingPoster } from "@/components/feed/listing-poster"
import { Row } from "@/components/feed/shelf-parts"
import type { ListingKind } from "@/lib/feedback"
import type { Listing } from "@/lib/feed-shelves"

const never = () => () => {}
let opened = 0
/** When the list was first shown: "8 days left" must not tick while it is read. */
const clock = () => (opened ||= Date.now())

export function MoreLikeThis({ kind, items }: { kind: ListingKind; items: { _id: string }[] }) {
  const now = useSyncExternalStore(never, clock, () => 0)
  if (items.length === 0 || now === 0) return null
  return (
    <section>
      <h2 className="mb-3 font-display text-[18px] font-bold leading-tight text-foreground">More like this</h2>
      <Row label="More like this">
        {items.map((item) => (
          <ListingPoster key={item._id} item={{ ...(item as Listing), type: kind }} now={now} />
        ))}
      </Row>
    </section>
  )
}
