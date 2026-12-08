/** The featured ring (extreme promotions) always leads the row, seen or not. */
import { expect, it, vi } from "vitest"
vi.mock("@/lib/auth-context", () => ({ useAuth: () => ({}) }))
vi.mock("@/lib/stories/store", () => ({}))
vi.mock("@/hooks/use-horizontal-scroll", () => ({ useHorizontalScroll: () => ({ ref: null }) }))
import { orderStories } from "@/components/stories/stories-rail"
import type { Story } from "@/lib/stories/api"

const s = (id: string, kind: Story["kind"], seen: boolean) => ({ id, kind, seen }) as Story

it("puts featured first, then unseen, then seen", () => {
  const out = orderStories([s("digest", "digest", true), s("tech", "category", false), s("featured", "featured", true)])
  expect(out.map((x) => x.id)).toEqual(["featured", "tech", "digest"])
})
