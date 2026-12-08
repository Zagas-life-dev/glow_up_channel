"use client"

import { useEffect, useState } from "react"
import type { CategoryCounts } from "@/lib/categories"
import { loadLiveVocabulary } from "@/lib/search/fuzzy"

/**
 * Live category counts and the title vocabulary, from
 * `/api/search/categories`. Fetched once per tab session and shared: every
 * picker and search box on the page reads the same answer, and the typo
 * vocabulary is loaded into the fuzzy engine as a side effect.
 */

type CategoryData = { counts: CategoryCounts; vocab: [string, number][] }

const STORAGE_KEY = "up-category-data-v1"
const TTL_MS = 10 * 60 * 1000

let memory: CategoryData | null = null
let inflight: Promise<CategoryData | null> | null = null

function readStored(): CategoryData | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { at: number; data: CategoryData }
    if (Date.now() - parsed.at > TTL_MS) return null
    return parsed.data
  } catch {
    return null
  }
}

export function loadCategoryData(): Promise<CategoryData | null> {
  if (memory) return Promise.resolve(memory)
  const stored = typeof window !== "undefined" ? readStored() : null
  if (stored) {
    memory = stored
    loadLiveVocabulary(stored.vocab)
    return Promise.resolve(stored)
  }
  if (inflight) return inflight
  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL
  if (!backendUrl) return Promise.resolve(null)
  inflight = fetch(`${backendUrl}/api/search/categories`)
    .then((res) => (res.ok ? res.json() : null))
    .then((body) => {
      const data = body?.success ? (body.data as CategoryData) : null
      if (data) {
        memory = data
        loadLiveVocabulary(data.vocab ?? [])
        try {
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ at: Date.now(), data }))
        } catch {
          // Storage full or blocked: the in-memory copy still serves this page.
        }
      }
      return data
    })
    .catch(() => null)
    .finally(() => {
      inflight = null
    })
  return inflight
}

export function useCategoryData(): CategoryData | null {
  const [data, setData] = useState<CategoryData | null>(memory)
  useEffect(() => {
    let alive = true
    void loadCategoryData().then((value) => {
      if (alive && value) setData(value)
    })
    return () => {
      alive = false
    }
  }, [])
  return data
}
