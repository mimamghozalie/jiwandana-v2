-- ==============================================================================
-- Migration SQL: Tambah kolom detail_bg_url pada tabel latber_events
-- Digunakan sebagai URL gambar background full halaman /latber/[slug],
-- terpisah dari kolom banner_url (logo/banner event).
-- Aman dijalankan ulang (idempoten).
-- ==============================================================================

ALTER TABLE public.latber_events
  ADD COLUMN IF NOT EXISTS detail_bg_url TEXT;

-- Cek hasil migrasi
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'latber_events'
  AND column_name = 'detail_bg_url';
