"use client"

import { Suspense, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import PageSkeleton from "@/components/skeletons/page-skeleton"
import { PageShell } from "@/components/layout/page-shell"
import { ResourcesBrowser } from "@/components/resources/resources-browser"
import { getCategory } from "@/lib/categories"

/**
 * The resources hub: shelves by field (components/resources/resources-browser).
 * The open field rides in `?cat=`, so back from a resource returns to it.
 */
function ResourcesHub() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [category, setCategory] = useState<string | null>(() => {
    const id = searchParams.get("cat")
    return getCategory(id) ? id : null
  })

  const pick = (id: string | null) => {
    setCategory(id)
    router.replace(id ? `/resources?cat=${encodeURIComponent(id)}` : "/resources", { scroll: false })
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  return (
    <PageShell fullWidth className="relative font-sans">
      <ResourcesBrowser category={category} onCategory={pick} className="mx-auto max-w-5xl pb-10" />
    </PageShell>
  )
}

export default function ResourcesPage() {
  // Suspense boundary is required: the hub reads `?cat=` via useSearchParams.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ResourcesHub />
    </Suspense>
  )
}
