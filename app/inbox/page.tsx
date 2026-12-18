import { redirect } from "next/navigation"

/** The inbox moved to /notifications (18 Dec 2026). Old links and pushes still land. */
export default function InboxRedirect() {
  redirect("/notifications")
}
