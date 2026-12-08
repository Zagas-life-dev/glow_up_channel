/**
 * The browse categories are defined twice — here for the picker and the
 * filter, and in the backend for the counts. They must be the same file, and
 * every tag they name must exist, or a category would count one set of
 * listings and show another.
 */

import { readFileSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import { CATEGORIES, CATEGORY_GROUPS } from "@/lib/categories"
import { TAG_BY_ID } from "@/lib/nlp/taxonomy"

const root = process.cwd()
const read = (path: string) => readFileSync(join(root, path), "utf8").replace(/\r\n/g, "\n")

describe("browse categories", () => {
  it("match the backend copy byte for byte", () => {
    expect(read("lib/categories/categories.json")).toBe(read("latest-glowup-channel/src/taxonomy/categories.json"))
  })

  it("name only tags that exist", () => {
    const missing = CATEGORIES.flatMap((c) => c.tags.filter((tag) => !TAG_BY_ID.has(tag)))
    expect(missing).toEqual([])
  })

  it("have unique ids and known groups", () => {
    const ids = CATEGORIES.map((c) => c.id)
    expect(new Set(ids).size).toBe(ids.length)
    const groups = new Set(CATEGORY_GROUPS.map((g) => g.id))
    expect(CATEGORIES.every((c) => groups.has(c.group))).toBe(true)
  })
})
