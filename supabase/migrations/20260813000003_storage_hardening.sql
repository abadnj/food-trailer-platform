-- ---------------------------------------------------------------------------
-- Storage hardening for the trailer-images bucket
--
-- The bucket is public-read, so every object in it is served from a URL on the
-- project domain. Without a type restriction a staff account could publish
-- arbitrary content (HTML, scripts, archives) from that origin, and without a
-- size cap a single upload can consume unbounded storage.
--
-- Restricting the bucket rather than only the client-side picker keeps the rule
-- server-side, where it cannot be bypassed by calling the storage API directly.
-- ---------------------------------------------------------------------------

update storage.buckets
set
  file_size_limit = 10485760, -- 10 MB per image
  allowed_mime_types = array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif'
  ]
where id = 'trailer-images';
