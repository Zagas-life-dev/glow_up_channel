"use client"

import { Switch } from "@/components/ui/switch"

/**
 * "Let readers download this file", for uploaded resources.
 *
 * Off by default: an uploaded file is read in the in-app viewer only. On, signed-in
 * readers also get a Download button for the original file. Used by the posting
 * page (providers and admins) and the edit dialog.
 */
export function DownloadToggle({
  checked,
  onCheckedChange,
}: {
  checked: boolean
  onCheckedChange: (next: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-up-md border border-border bg-card p-4">
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-foreground">Allow downloads</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">
          {checked
            ? "On: signed-in readers can download the original file."
            : "Off: readers can only view it on UP."}
        </span>
      </span>
      <Switch checked={checked} onCheckedChange={onCheckedChange} aria-label="Allow downloads" />
    </label>
  )
}

export default DownloadToggle
