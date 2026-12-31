/**
 * What the reader has not seen comes first, inside one page of For You.
 *
 * The server draws a new order on every visit but does not know what was scrolled past
 * lately, so a listing seen this morning could open the feed again tonight. Paid slots
 * keep their places, and only a page is reordered, so the next page still follows on.
 */

const kindOf = (item: Record<string, unknown>) => String(item.contentType ?? item.type ?? "")
/** Never more than this many of one kind in a row, as on the server. */
const MAX_RUN = 3

export function unseenFirst<T extends Record<string, any>>(items: T[], seen: ReadonlySet<string>, isPaid: (item: T) => boolean): T[] {
  const wasSeen = (item: T) => seen.has(`${kindOf(item)}:${item._id}`)
  const free = items.filter((item) => !isPaid(item))
  const fresh = free.filter((item) => !wasSeen(item))
  if (fresh.length === 0 || fresh.length === free.length) return items
  const old = free.filter(wasSeen)
  const out: T[] = []
  for (const item of items) {
    if (isPaid(item)) {
      out.push(item)
      continue
    }
    const from = fresh.length > 0 ? fresh : old
    const run = out.slice(-MAX_RUN).map(kindOf)
    const full = run.length === MAX_RUN && run.every((kind) => kind === run[0])
    const pick = full ? from.findIndex((next) => kindOf(next) !== run[0]) : 0
    out.push(from.splice(Math.max(0, pick), 1)[0])
  }
  return out
}
