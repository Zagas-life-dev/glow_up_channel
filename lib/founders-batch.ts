"use client"

/** UP Founders Batch 2027. Backend: routes/foundersBatch2027.js. */

import ApiClient from "@/lib/api-client"

const BASE = `${process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8080"}/api/business/founders`

export const BUSINESS_CATEGORIES = [
  { value: "startup", label: "Startup" },
  { value: "sme", label: "SME" },
  { value: "growing_business", label: "Growing business" },
  { value: "social_enterprise", label: "Social enterprise" },
  { value: "organisation", label: "Organisation" },
] as const

export const PROGRAMME_AREAS = [
  { value: "visibility", label: "Business visibility", body: "Build your presence within the UP ecosystem and get your business in front of a relevant audience." },
  { value: "distribution", label: "Opportunity distribution", body: "Access UP's distribution channels to help your business reach relevant young Africans." },
  { value: "talent", label: "Talent access", body: "Connect with young people looking for opportunities to learn, work and contribute." },
  { value: "growth", label: "Growth opportunities", body: "Discover relevant opportunities, programmes and connections that can support your business." },
  { value: "support", label: "Business support", body: "Benefit from a relationship with a platform invested in helping businesses connect with Africa's next generation." },
] as const

export type BusinessProfile = {
  name: string
  category: string
  about: string
  website: string | null
  location: string
  contactName: string
  phone: string
  goals: string[]
}

export type ApplicationStatus = "applied" | "selected" | "paid" | "declined"

export type FoundersApplication = {
  _id: string
  status: ApplicationStatus
  business: BusinessProfile
  createdAt: string
  paidAt: string | null
  amountNgn: number | null
  reference: string | null
}

export type AdminApplication = FoundersApplication & { email: string | null; extraPayments: string[] }

export type FoundersOffer = { slots: number; priceNgn: number; closesAt: string; opensAt: string; open: boolean; full: boolean }

async function read<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => null)
  if (!res.ok || !json?.success) throw new Error(json?.message || "Something went wrong. Try again shortly.")
  return json.data as T
}

/** Signed-in calls renew an expired session by themselves. */
async function authed<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  return read<T>(
    await ApiClient.makeAuthenticatedRequest(`${BASE}${path}`, {
      method,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
  )
}

export const getOffer = async () => read<FoundersOffer>(await fetch(BASE))
export const getMyApplication = async () => (await authed<{ application: FoundersApplication | null }>("/me")).application
export const applyToFounders = (business: BusinessProfile) => authed<{ application: FoundersApplication }>("/apply", "POST", business)
export const startFoundersPayment = () => authed<{ authorizationUrl: string }>("/pay", "POST")
export const confirmFoundersPayment = async (reference: string) => (await authed<{ paid: boolean }>("/confirm", "POST", { reference })).paid
export const getFoundersApplications = (status: ApplicationStatus) =>
  authed<{ slots: number; counts: Record<ApplicationStatus, number>; applications: AdminApplication[] }>(`/admin?status=${status}`)
export const reviewFoundersApplication = (id: string, status: "selected" | "declined") =>
  authed(`/admin/${encodeURIComponent(id)}`, "PATCH", { status })
