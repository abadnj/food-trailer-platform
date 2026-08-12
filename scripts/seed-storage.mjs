/**
 * Uploads a placeholder image to every seeded trailer photo path.
 *
 * `supabase/seed.sql` creates trailer_photos rows pointing at paths under
 * `seed/`, but SQL can't write to Storage, so those objects don't exist and
 * the images 400 in local development. This script fills them in.
 *
 * It does NOT create database records — it only backs the paths the seed
 * already declared, so local dev renders cleanly without inventing inventory.
 *
 * Usage:  node scripts/seed-storage.mjs
 * Safe to re-run; existing objects are overwritten.
 */
import { createClient } from "@supabase/supabase-js"
import { config as loadEnv } from "dotenv"
import sharp from "sharp"

loadEnv({ path: ".env.local", quiet: true })

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !serviceRoleKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Is .env.local set up?"
  )
  process.exit(1)
}

if (!/127\.0\.0\.1|localhost/.test(url)) {
  console.error(
    `Refusing to run against a non-local Supabase instance (${url}).\n` +
      "This script is for local development seed data only."
  )
  process.exit(1)
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

/** A neutral grey placeholder with the unit label, clearly not a real photo. */
async function placeholderImage(label) {
  const width = 1200
  const height = 900
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <rect width="${width}" height="${height}" fill="#e7e5e4"/>
      <g fill="none" stroke="#a8a29e" stroke-width="14" stroke-linecap="round">
        <rect x="270" y="330" width="540" height="270" rx="24"/>
        <path d="M810 450h120l60 90v60H810z"/>
        <circle cx="420" cy="645" r="50"/>
        <circle cx="900" cy="645" r="50"/>
      </g>
      <text x="600" y="780" text-anchor="middle" font-family="sans-serif"
            font-size="42" fill="#78716c">${label}</text>
      <text x="600" y="836" text-anchor="middle" font-family="sans-serif"
            font-size="28" fill="#a8a29e">Placeholder image</text>
    </svg>`

  return sharp(Buffer.from(svg)).jpeg({ quality: 82 }).toBuffer()
}

const { data: photos, error } = await supabase
  .from("trailer_photos")
  .select("storage_path, alt_text, trailers(unit_number)")

if (error) {
  console.error("Could not read trailer_photos:", error.message)
  process.exit(1)
}

const seeded = (photos ?? []).filter((photo) =>
  photo.storage_path.startsWith("seed/")
)

if (seeded.length === 0) {
  console.log("No seeded photo paths found — nothing to upload.")
  process.exit(0)
}

let uploaded = 0
for (const photo of seeded) {
  const label = photo.trailers?.unit_number ?? "Trailer"
  const body = await placeholderImage(label)

  const { error: uploadError } = await supabase.storage
    .from("trailer-images")
    .upload(photo.storage_path, body, {
      contentType: "image/jpeg",
      cacheControl: "3600",
      upsert: true,
    })

  if (uploadError) {
    console.error(`  failed ${photo.storage_path}: ${uploadError.message}`)
  } else {
    uploaded += 1
  }
}

console.log(
  `Uploaded ${uploaded}/${seeded.length} placeholder images to trailer-images.`
)
