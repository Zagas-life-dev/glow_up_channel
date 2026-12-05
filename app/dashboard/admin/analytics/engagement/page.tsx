import { redirect } from "next/navigation"

/** Section landing: its first page, until the section gets its own summary page. */
export default function Page() {
  redirect("/dashboard/admin/analytics/retention")
}
