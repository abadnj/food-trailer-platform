"use client"

import * as React from "react"
import { Eye } from "lucide-react"

import { getDocumentSignedUrl } from "@/lib/documents/actions"
import { Button } from "@/components/ui/button"

/**
 * Opens a private document.
 *
 * The signed URL is requested at the moment of the click and never rendered into
 * the page. Embedding one in markup would leave a working link to a driver's
 * licence sitting in the HTML, in the DOM, and in anything that scrapes or caches
 * the page — long after the viewer navigated away. Access is re-checked
 * server-side each time it is minted.
 */
export function DocumentPreviewButton({
  documentId,
  label = "Preview",
  size = "sm",
  variant = "outline",
}: {
  documentId: string
  label?: string
  size?: "sm" | "default"
  variant?: "outline" | "ghost" | "default"
}) {
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function open() {
    setPending(true)
    setError(null)
    try {
      const result = await getDocumentSignedUrl(documentId)
      if (result.url) {
        window.open(result.url, "_blank", "noopener,noreferrer")
      } else {
        setError(result.error ?? "We couldn't open that document.")
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button
        type="button"
        size={size}
        variant={variant}
        onClick={open}
        disabled={pending}
      >
        <Eye className="mr-1 size-4" aria-hidden />
        {pending ? "Opening…" : label}
      </Button>
      {error && (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      )}
    </span>
  )
}
