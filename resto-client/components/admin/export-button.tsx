"use client"

/** Admin CSV export trigger. Surfaces API failures as a toast. */
import * as React from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { downloadFile } from "@/lib/api/client"

export function ExportButton({
  path,
  filename,
  label,
  disabled,
}: {
  path: string
  filename: string
  label: string
  disabled?: boolean
}) {
  const [pending, setPending] = React.useState(false)

  return (
    <Button
      size="sm"
      variant="outline"
      className="h-8 rounded-lg text-xs"
      disabled={disabled || pending}
      onClick={async () => {
        setPending(true)
        try {
          await downloadFile(path, filename)
        } catch (error) {
          toast.error(
            error instanceof Error ? error.message : "Could not export the file.",
          )
        } finally {
          setPending(false)
        }
      }}
    >
      {pending ? "Exporting…" : label}
    </Button>
  )
}
