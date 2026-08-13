/**
 * Storage security, photo bookkeeping and log integrity, against the real
 * local stack.
 *
 * The photo actions are driven with a genuine staff session (not the service
 * role) so the storage policies and table grants are the things being tested.
 */
import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

const holder = vi.hoisted(() => ({
  client: null as unknown as SupabaseClient,
}))

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => holder.client,
}))

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }))
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    const error = new Error("NEXT_REDIRECT")
    ;(error as Error & { digest?: string }).digest = `NEXT_REDIRECT;replace;${path}`
    throw error
  },
}))

import { createAdminClient } from "@/lib/supabase/admin"

const { addPhotoRecord, deletePhoto, setPrimaryPhoto } = await import(
  "@/app/admin/trailers/actions"
)

const admin = createAdminClient()
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const PASSWORD = "storage-test-password-1234"
const stamp = process.hrtime.bigint().toString().slice(-9)
const BUCKET = "trailer-images"

/** A tiny but genuine PNG, so mime sniffing has something real to read. */
const PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==",
  "base64"
)

const createdUserIds: string[] = []
const uploadedPaths: string[] = []
let staffClient: SupabaseClient
let plainClient: SupabaseClient
let anonClient: SupabaseClient
let trailerId: string
let otherTrailerId: string
let staffUserId: string

async function createUser(label: string, roleName?: string) {
  const email = `storage-${label}-${stamp}@example.test`
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
  })
  if (error || !data.user) throw new Error(`createUser failed: ${error?.message}`)
  createdUserIds.push(data.user.id)

  if (roleName) {
    const { data: role } = await admin
      .from("roles")
      .select("id")
      .eq("name", roleName)
      .single()
    await admin
      .from("user_roles")
      .insert({ user_id: data.user.id, role_id: role!.id })
  }

  const client = createSupabaseClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error: signInError } = await client.auth.signInWithPassword({
    email,
    password: PASSWORD,
  })
  if (signInError) throw new Error(`sign-in failed: ${signInError.message}`)

  return { id: data.user.id, client }
}

beforeAll(async () => {
  const { data: location, error } = await admin
    .from("locations")
    .select("id")
    .eq("code", "MAIN")
    .single()
  if (error) {
    throw new Error(
      `Local Supabase is not reachable — run "npx supabase start" first. (${error.message})`
    )
  }

  const mk = async (suffix: string) => {
    const { data } = await admin
      .from("trailers")
      .insert({
        location_id: location.id,
        unit_number: `ST-${suffix}-${stamp}`,
        slug: `st-${suffix}-${stamp}`,
        name: `Storage Fixture ${suffix}`,
        daily_rate: 100,
        minimum_rental_days: 1,
        rental_enabled: true,
        website_visible: true,
      })
      .select("id")
      .single()
    return data!.id as string
  }

  trailerId = await mk("main")
  otherTrailerId = await mk("other")

  const staff = await createUser("staff", "admin")
  staffUserId = staff.id
  staffClient = staff.client

  const plain = await createUser("plain")
  plainClient = plain.client

  anonClient = createSupabaseClient(SUPABASE_URL, ANON_KEY, {
    auth: { persistSession: false },
  })
}, 60_000)

afterAll(async () => {
  if (uploadedPaths.length) {
    await admin.storage.from(BUCKET).remove(uploadedPaths)
  }
  for (const id of [trailerId, otherTrailerId]) {
    if (id) {
      await admin.from("trailer_photos").delete().eq("trailer_id", id)
      await admin.from("trailers").delete().eq("id", id)
    }
  }
  for (const id of createdUserIds) await admin.auth.admin.deleteUser(id)
})

describe("storage upload authorization", () => {
  it("refuses an anonymous upload", async () => {
    const path = `${trailerId}/anon-${stamp}.png`
    const { error } = await anonClient.storage
      .from(BUCKET)
      .upload(path, PNG_BYTES, { contentType: "image/png" })

    expect(error).not.toBeNull()

    // Prove nothing landed, rather than trusting the error alone.
    const { data } = await admin.storage.from(BUCKET).list(trailerId)
    expect((data ?? []).some((entry) => entry.name.startsWith("anon-"))).toBe(
      false
    )
  })

  it("refuses an authenticated user with no trailer permission", async () => {
    const path = `${trailerId}/plain-${stamp}.png`
    const { error } = await plainClient.storage
      .from(BUCKET)
      .upload(path, PNG_BYTES, { contentType: "image/png" })

    expect(error).not.toBeNull()

    const { data } = await admin.storage.from(BUCKET).list(trailerId)
    expect((data ?? []).some((entry) => entry.name.startsWith("plain-"))).toBe(
      false
    )
  })

  it("allows a permitted staff member and serves the object publicly", async () => {
    const path = `${trailerId}/staff-${stamp}.png`
    const { error } = await staffClient.storage
      .from(BUCKET)
      .upload(path, PNG_BYTES, { contentType: "image/png" })
    expect(error).toBeNull()
    uploadedPaths.push(path)

    const { data: publicUrl } = anonClient.storage
      .from(BUCKET)
      .getPublicUrl(path)
    const response = await fetch(publicUrl.publicUrl)
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toContain("image")
  })

  it("refuses an anonymous delete of an existing object", async () => {
    const path = uploadedPaths[0]
    await anonClient.storage.from(BUCKET).remove([path])

    // The object must still be there whether or not an error was surfaced.
    const { error } = await admin.storage.from(BUCKET).download(path)
    expect(error).toBeNull()
  })
})

describe("bucket content restrictions", () => {
  it("rejects a non-image mime type", async () => {
    const path = `${trailerId}/payload-${stamp}.html`
    const { error } = await staffClient.storage
      .from(BUCKET)
      .upload(path, Buffer.from("<script>alert(1)</script>"), {
        contentType: "text/html",
      })

    expect(error).not.toBeNull()
  })

  it("rejects a file larger than the bucket limit", async () => {
    const path = `${trailerId}/huge-${stamp}.png`
    const oversized = Buffer.alloc(11 * 1024 * 1024, 1)
    const { error } = await staffClient.storage
      .from(BUCKET)
      .upload(path, oversized, { contentType: "image/png" })

    expect(error).not.toBeNull()
  })
})

describe("photo records track storage", () => {
  function photoForm(path: string, type = "exterior") {
    const form = new FormData()
    form.set("storage_path", path)
    form.set("photo_type", type)
    form.set("alt_text", "Fixture photo")
    return form
  }

  it("refuses a storage path belonging to another trailer", async () => {
    holder.client = staffClient
    const state = await addPhotoRecord(
      trailerId,
      {},
      photoForm(`${otherTrailerId}/somebody-elses.png`)
    )

    expect(state.error).toBeDefined()
    const { count } = await admin
      .from("trailer_photos")
      .select("id", { count: "exact", head: true })
      .eq("trailer_id", trailerId)
    expect(count ?? 0).toBe(0)
  })

  it("refuses a traversal path", async () => {
    holder.client = staffClient
    const state = await addPhotoRecord(
      trailerId,
      {},
      photoForm(`${trailerId}/../${otherTrailerId}/x.png`)
    )
    expect(state.error).toBeDefined()
  })

  it("rejects an invalid photo type instead of failing at the database", async () => {
    holder.client = staffClient
    const state = await addPhotoRecord(
      trailerId,
      {},
      photoForm(`${trailerId}/typed-${stamp}.png`, "not-a-real-type")
    )
    expect(state.error).toBe("Choose a valid photo type.")
  })

  it("records the first photo as primary and audits it", async () => {
    const path = `${trailerId}/first-${stamp}.png`
    holder.client = staffClient
    await staffClient.storage
      .from(BUCKET)
      .upload(path, PNG_BYTES, { contentType: "image/png" })
    uploadedPaths.push(path)

    const state = await addPhotoRecord(trailerId, {}, photoForm(path))
    expect(state.error).toBeUndefined()

    const { data: photos } = await admin
      .from("trailer_photos")
      .select("id, is_primary, storage_path")
      .eq("trailer_id", trailerId)
    expect(photos).toHaveLength(1)
    expect(photos![0].is_primary).toBe(true)

    const { data: audits } = await admin
      .from("audit_logs")
      .select("action, user_id")
      .eq("entity_id", trailerId)
      .eq("action", "trailer.photo_added")
    expect(audits?.length).toBeGreaterThan(0)
    expect(audits![0].user_id).toBe(staffUserId)
  })

  it("will not make another trailer's photo primary here", async () => {
    // A photo that belongs to the other trailer, and is primary there.
    const { data: foreign } = await admin
      .from("trailer_photos")
      .insert({
        trailer_id: otherTrailerId,
        storage_path: `${otherTrailerId}/foreign-${stamp}.png`,
        is_primary: true,
        sort_order: 0,
      })
      .select("id")
      .single()

    holder.client = staffClient
    await setPrimaryPhoto(trailerId, foreign!.id)

    // The foreign photo must be untouched, and it must not have been adopted.
    const { data: after } = await admin
      .from("trailer_photos")
      .select("trailer_id, is_primary")
      .eq("id", foreign!.id)
      .single()
    expect(after!.trailer_id).toBe(otherTrailerId)
    expect(after!.is_primary).toBe(true)
  })

  it("deletes the row and the object together, and audits the deletion", async () => {
    const path = `${trailerId}/doomed-${stamp}.png`
    await staffClient.storage
      .from(BUCKET)
      .upload(path, PNG_BYTES, { contentType: "image/png" })

    const { data: photo } = await admin
      .from("trailer_photos")
      .insert({
        trailer_id: trailerId,
        storage_path: path,
        is_primary: false,
        sort_order: 5,
      })
      .select("id")
      .single()

    holder.client = staffClient
    await deletePhoto(trailerId, photo!.id)

    const { data: row } = await admin
      .from("trailer_photos")
      .select("id")
      .eq("id", photo!.id)
      .maybeSingle()
    expect(row).toBeNull()

    const { error: downloadError } = await admin.storage
      .from(BUCKET)
      .download(path)
    expect(downloadError).not.toBeNull()

    const { data: audits } = await admin
      .from("audit_logs")
      .select("action")
      .eq("entity_id", trailerId)
      .eq("action", "trailer.photo_deleted")
    expect(audits?.length).toBeGreaterThan(0)
  })

  it("does not delete a photo belonging to a different trailer", async () => {
    const { data: foreign } = await admin
      .from("trailer_photos")
      .insert({
        trailer_id: otherTrailerId,
        storage_path: `${otherTrailerId}/keep-${stamp}.png`,
        is_primary: false,
        sort_order: 9,
      })
      .select("id")
      .single()

    holder.client = staffClient
    await deletePhoto(trailerId, foreign!.id)

    const { data: still } = await admin
      .from("trailer_photos")
      .select("id")
      .eq("id", foreign!.id)
      .maybeSingle()
    expect(still).not.toBeNull()
  })
})

describe("log integrity", () => {
  it("stamps audit rows with the acting user and a timestamp", async () => {
    const { data } = await admin
      .from("audit_logs")
      .select("id, user_id, action, entity_type, created_at")
      .eq("entity_id", trailerId)
      .order("created_at", { ascending: false })
      .limit(1)
      .single()

    expect(data!.user_id).toBe(staffUserId)
    expect(data!.entity_type).toBe("trailer")
    expect(data!.created_at).toBeTruthy()
  })

  it("refuses updates and deletes from a staff session", async () => {
    const { data: row } = await admin
      .from("audit_logs")
      .select("id, action")
      .eq("entity_id", trailerId)
      .limit(1)
      .single()

    await staffClient
      .from("audit_logs")
      .update({ action: "tampered" })
      .eq("id", row!.id)
    await staffClient.from("audit_logs").delete().eq("id", row!.id)

    const { data: after } = await admin
      .from("audit_logs")
      .select("action")
      .eq("id", row!.id)
      .maybeSingle()
    expect(after).not.toBeNull()
    expect(after!.action).toBe(row!.action)
  })

  it("keeps activity descriptions readable and free of raw identifiers", async () => {
    const { data } = await admin
      .from("activity_logs")
      .select("description")
      .not("description", "is", null)
      .limit(25)

    for (const row of data ?? []) {
      expect(row.description!.length).toBeGreaterThan(3)
      // A UUID in prose means an identifier leaked into operator-facing text.
      expect(
        /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(
          row.description!
        )
      ).toBe(false)
    }
  })
})

describe("settings exposure", () => {
  it("shows anonymous visitors public settings only", async () => {
    const { data } = await anonClient.from("system_settings").select("key, is_public")
    expect((data ?? []).length).toBeGreaterThan(0)
    expect((data ?? []).every((row) => row.is_public)).toBe(true)
  })

  it("marks nothing credential-shaped as public", async () => {
    const { data } = await admin
      .from("system_settings")
      .select("key, value, is_public")
      .eq("is_public", true)

    for (const row of data ?? []) {
      expect(row.key).not.toMatch(/secret|token|api_key|password|private/i)
      expect(JSON.stringify(row.value)).not.toMatch(/^"(sk|pk)_/)
    }
  })

  it("refuses an anonymous settings write", async () => {
    const { data: target } = await admin
      .from("system_settings")
      .select("id, value")
      .eq("is_public", true)
      .limit(1)
      .single()

    await anonClient
      .from("system_settings")
      .update({ value: JSON.stringify("hijacked") })
      .eq("id", target!.id)

    const { data: after } = await admin
      .from("system_settings")
      .select("value")
      .eq("id", target!.id)
      .single()
    expect(after!.value).toEqual(target!.value)
  })
})

describe("integration tables stay private", () => {
  it("hides integration and webhook events from anonymous callers", async () => {
    for (const table of ["integration_events", "webhook_events"] as const) {
      const { data } = await anonClient.from(table).select("id").limit(1)
      expect(data ?? []).toHaveLength(0)
    }
  })

  it("hides them from an authenticated user without settings.view", async () => {
    for (const table of ["integration_events", "webhook_events"] as const) {
      const { data } = await plainClient.from(table).select("id").limit(1)
      expect(data ?? []).toHaveLength(0)
    }
  })

  it("enforces webhook idempotency per provider and external id", async () => {
    const externalId = `evt-${stamp}`
    const row = {
      provider: "stripe" as const,
      external_event_id: externalId,
      event_type: "test.event",
    }

    const first = await admin.from("webhook_events").insert(row)
    expect(first.error).toBeNull()

    const duplicate = await admin.from("webhook_events").insert(row)
    expect(duplicate.error?.code).toBe("23505")

    await admin
      .from("webhook_events")
      .delete()
      .eq("external_event_id", externalId)
  })

  it("still allows many rows with no external id", async () => {
    const rows = [
      { provider: "zoho_crm" as const, event_type: `no-id-${stamp}` },
      { provider: "zoho_crm" as const, event_type: `no-id-${stamp}` },
    ]
    const { error } = await admin.from("webhook_events").insert(rows)
    expect(error).toBeNull()

    await admin.from("webhook_events").delete().eq("event_type", `no-id-${stamp}`)
  })
})
