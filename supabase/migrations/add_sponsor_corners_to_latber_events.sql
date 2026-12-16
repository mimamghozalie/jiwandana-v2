-- ==============================================================================
-- Migration SQL: Tambah kolom sponsor_left_url & sponsor_right_url pada latber_events
-- serta siapkan bucket Supabase Storage 'cms-media' (folder: latber-assets, maks 5 MB).
-- Aman dijalankan ulang (idempoten).
-- ==============================================================================

ALTER TABLE public.latber_events
  ADD COLUMN IF NOT EXISTS sponsor_left_url TEXT,
  ADD COLUMN IF NOT EXISTS sponsor_right_url TEXT;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'cms-media',
  'cms-media',
  true,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];

-- Cek hasil migrasi
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'latber_events'
  AND column_name IN ('sponsor_left_url', 'sponsor_right_url')
ORDER BY column_name;

SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id = 'cms-media';
