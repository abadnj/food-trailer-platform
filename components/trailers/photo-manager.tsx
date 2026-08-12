"use client"

import * as React from "react"
import { useActionState } from "react"
import { ArrowDown, ArrowUp, Star, Trash2, Upload } from "lucide-react"

import { createClient } from "@/lib/supabase/client"
import { trailerImageUrl } from "@/lib/utils/images"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { ConfirmAction } from "@/components/admin/confirm-action"
import { EmptyState } from "@/components/shared/empty-state"
import { TrailerImage } from "@/components/trailers/trailer-image"
import type { TrailerPhoto } from "@/types/domain"

import type { TrailerFormState } from "@/app/admin/trailers/actions"

export function PhotoManager({
  trailerId,
  photos,
  addAction,
  setPrimaryAction,
  moveAction,
  deleteAction,
  canEdit,
}: {
  trailerId: string
  photos: TrailerPhoto[]
  addAction: (prev: TrailerFormState, formData: FormData) => Promise<TrailerFormState>
  setPrimaryAction: (photoId: string) => Promise<void>
  moveAction: (photoId: string, direction: "up" | "down") => Promise<void>
  deleteAction: (photoId: string) => Promise<void>
  canEdit: boolean
}) {
  const [state, formAction, pending] = useActionState<TrailerFormState, FormData>(
    addAction,
    {}
  )
  const [uploading, setUploading] = React.useState(false)
  const [uploadError, setUploadError] = React.useState<string | null>(null)
  const [storagePath, setStoragePath] = React.useState("")

  // Clear the form after a successful save. Derived during render rather than
  // in an effect; bumping `resetKey` remounts the form to clear its inputs.
  const [seenState, setSeenState] = React.useState(state)
  const [resetKey, setResetKey] = React.useState(0)
  if (state !== seenState) {
    setSeenState(state)
    if (state.success) {
      setStoragePath("")
      setResetKey((key) => key + 1)
    }
  }

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    setUploading(true)
    setUploadError(null)

    const extension = file.name.split(".").pop()?.toLowerCase() ?? "jpg"
    const path = `${trailerId}/${crypto.randomUUID()}.${extension}`

    const supabase = createClient()
    const { error } = await supabase.storage
      .from("trailer-images")
      .upload(path, file, { cacheControl: "3600", upsert: false })

    setUploading(false)

    if (error) {
      setUploadError("Upload failed. Check the file type and try again.")
      return
    }

    setStoragePath(path)
  }

  const ordered = [...photos].sort((a, b) => a.sort_order - b.sort_order)

  return (
    <div className="grid gap-6">
      {canEdit && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add a photo</CardTitle>
          </CardHeader>
          <CardContent>
            <form key={resetKey} action={formAction} className="grid gap-4">
              <input type="hidden" name="storage_path" value={storagePath} />
              {state.error && (
                <Alert variant="destructive">
                  <AlertDescription>{state.error}</AlertDescription>
                </Alert>
              )}
              {uploadError && (
                <Alert variant="destructive">
                  <AlertDescription>{uploadError}</AlertDescription>
                </Alert>
              )}
              <div className="grid gap-2">
                <Label htmlFor="photo-file">Image file</Label>
                <Input
                  id="photo-file"
                  type="file"
                  accept="image/*"
                  onChange={handleUpload}
                  disabled={uploading}
                />
                {uploading && (
                  <p className="text-xs text-muted-foreground">Uploading…</p>
                )}
                {storagePath && !uploading && (
                  <p className="text-xs text-emerald-700">
                    Uploaded. Add details and save.
                  </p>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="alt_text">Alt text</Label>
                  <Input
                    id="alt_text"
                    name="alt_text"
                    placeholder="Describes the image for screen readers"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="photo_type">Photo type</Label>
                  <Select name="photo_type" defaultValue="exterior">
                    <SelectTrigger id="photo_type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="exterior">Exterior</SelectItem>
                      <SelectItem value="interior">Interior</SelectItem>
                      <SelectItem value="equipment">Equipment</SelectItem>
                      <SelectItem value="detail">Detail</SelectItem>
                      <SelectItem value="floor_plan">Floor plan</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="caption">Caption</Label>
                <Input id="caption" name="caption" />
              </div>
              <Button
                type="submit"
                disabled={pending || uploading || !storagePath}
                className="justify-self-start"
              >
                <Upload className="mr-1 size-4" aria-hidden />
                {pending ? "Saving…" : "Add photo"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {ordered.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {ordered.map((photo, index) => (
            <li key={photo.id} className="overflow-hidden rounded-lg border bg-background">
              <div className="relative aspect-[4/3] bg-muted">
                <TrailerImage
                  src={trailerImageUrl(photo.storage_path)}
                  alt={photo.alt_text ?? "Trailer photo"}
                  sizes="(min-width: 1280px) 22vw, (min-width: 640px) 45vw, 92vw"
                />
                {photo.is_primary && (
                  <Badge className="absolute left-2 top-2">Primary</Badge>
                )}
              </div>
              <div className="p-3">
                <p className="truncate text-sm font-medium">
                  {photo.alt_text || photo.caption || "Untitled photo"}
                </p>
                <p className="text-xs capitalize text-muted-foreground">
                  {photo.photo_type.replace("_", " ")}
                </p>
                {canEdit && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {!photo.is_primary && (
                      <form action={setPrimaryAction.bind(null, photo.id)}>
                        <Button type="submit" variant="outline" size="sm" title="Set as primary">
                          <Star className="size-3.5" aria-hidden />
                          <span className="sr-only">Set as primary</span>
                        </Button>
                      </form>
                    )}
                    <form action={moveAction.bind(null, photo.id, "up")}>
                      <Button
                        type="submit"
                        variant="outline"
                        size="sm"
                        disabled={index === 0}
                        title="Move up"
                      >
                        <ArrowUp className="size-3.5" aria-hidden />
                        <span className="sr-only">Move up</span>
                      </Button>
                    </form>
                    <form action={moveAction.bind(null, photo.id, "down")}>
                      <Button
                        type="submit"
                        variant="outline"
                        size="sm"
                        disabled={index === ordered.length - 1}
                        title="Move down"
                      >
                        <ArrowDown className="size-3.5" aria-hidden />
                        <span className="sr-only">Move down</span>
                      </Button>
                    </form>
                    <div className="ml-auto">
                      <ConfirmAction
                        action={deleteAction.bind(null, photo.id)}
                        title="Remove this photo?"
                        description="The photo record and its uploaded file are both removed. If this was the primary photo, the next one takes over. This is recorded in the audit log."
                        confirmLabel="Remove photo"
                        destructive
                        className="text-red-600 hover:text-red-700"
                        triggerIcon={<Trash2 className="size-3.5" aria-hidden />}
                        srLabel="Remove photo"
                      />
                    </div>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title="No photos yet."
          description="Upload photos to show this trailer on the public website."
        />
      )}
    </div>
  )
}
