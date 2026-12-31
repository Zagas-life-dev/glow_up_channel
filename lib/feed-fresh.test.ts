import { describe, expect, it } from "vitest"
import { unseenFirst } from "./feed-fresh"

const row = (_id: string, contentType = "job", paid = false) => ({ _id, contentType, paid })
const paid = (item: { paid: boolean }) => item.paid
const ids = (items: { _id: string }[]) => items.map((item) => item._id).join("")

describe("what has not been seen comes first", () => {
  it("moves seen listings to the end and keeps the order otherwise", () => {
    const items = [row("a"), row("b", "event"), row("c"), row("d", "event")]
    expect(ids(unseenFirst(items, new Set(["job:a", "event:b"]), paid))).toBe("cdab")
  })

  it("leaves paid slots where they are, seen or not", () => {
    const items = [row("P", "job", true), row("a"), row("Q", "event", true), row("b")]
    expect(ids(unseenFirst(items, new Set(["job:P", "job:a"]), paid))).toBe("PbQa")
  })

  it("does not put four of a kind in a row while another kind is waiting", () => {
    const items = [row("x", "event"), row("a"), row("b"), row("c"), row("d"), row("e", "event")]
    expect(ids(unseenFirst(items, new Set(["event:x"]), paid))).toBe("abcedx")
  })

  it("loses and repeats nothing, and does nothing when all or none were seen", () => {
    const items = [row("a"), row("b")]
    expect(unseenFirst(items, new Set(), paid)).toBe(items)
    expect(unseenFirst(items, new Set(["job:a", "job:b"]), paid)).toBe(items)
  })
})
