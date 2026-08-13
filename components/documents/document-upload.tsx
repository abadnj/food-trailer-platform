"use client"

import * as React from "react"
import { useActionState } from "react"
import { Upload } from "lucide-react"

import { uploadCustomerDocument } from "@/lib/documents/actions"
import {
  EXTENSION_FOR_MIME,
  MAX_DOCUMENT_BYTES,
  MAX_DOCUMENT_MB,
  type DocumentActionState,
} from "@/lib/documents/shared"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/**
 * Upload one document type.
 *
 * The limits shown here are the backend's actual limits, imported from the same
 * module the server validates against — a UI that advertised a larger cap than
 * storage accepts would send customers into a failure they can't diagnose.
 *
 * Client-side checks are courtesy only. The server re-validates declared type,
 * real extension and size, because none of those can be trusted from a browser.
 */

// Built from the same map the server validates against, so the picker and the
// server can never disagree about what is acceptable.
const ACCEPT = Object.values(EXTENSION_FOR_MIME)
  .flat()
  .map((extension) => `.${extension}`)
  .join(",")

export function DocumentUpload({
  documentType,
  label,
  description,
  requiresExpiry = false,
  reservationId,
}: {
  documentType: string
  label: string
  description?: string
  /** Insurance and licences are only meaningful with an expiry date. */
  requiresExpiry?: boolean
  reservationId?: string
}) {
  const [state, formAction, pending] = useActionState<
    DocumentActionState,
    FormData
  >(uploadCustomerDocument, {})

  const [fileName, setFileName] = React.useState<string | null>(null)
  const [localError, setLocalError] = React.useState<string | null>(null)
  const inputId = `file-${documentType}`

  function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    setLocalError(null)

    if (!file) {
      setFileName(null)
      return
    }

    if (file.size > MAX_DOCUMENT_BYTES) {
      setLocalError(`That file is larger than the ${MAX_DOCUMENT_MB} MB limit.`)
      setFileName(null)
      event.target.value = ""
      return
    }

    setFileName(file.name)
  }

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="document_type" value={documentType} />
      {reservationId && (
        <input type="hidden" name="reservation_id" value={reservationId} />
      )}

      <div className="grid gap-1.5">
        <Label htmlFor={inputId}>{label}</Label>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
        <Input
          id={inputId}
          name="file"
          type="file"
          accept={ACCEPT}
          onChange={onFileChange}
          required
        />
        <p className="text-xs text-muted-foreground">
          JPG, PNG, WEBP, HEIC or PDF · up to {MAX_DOCUMENT_MB} MB
        </p>
      </div>

      {requiresExpiry && (
        <div className="grid gap-1.5 sm:max-w-[220px]">
          <Label htmlFor={`expiry-${documentType}`}>
            Expiry date{" "}
            <span className="font-normal text-muted-foreground">
              (if shown on the document)
            </span>
          </Label>
          <Input
            id={`expiry-${documentType}`}
            name="expiration_date"
            type="date"
          />
        </div>
      )}

      {(localError || state.error) && (
        <Alert variant="destructive">
          <AlertDescription>{localError ?? state.error}</AlertDescription>
        </Alert>
      )}

      {state.success && (
        <Alert>
          <AlertDescription>{state.success}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" size="sm" disabled={pending || !fileName}>
        <Upload className="mr-1 size-4" aria-hidden />
        {pending ? "Uploading…" : "Upload"}
      </Button>
    </form>
  )
}
