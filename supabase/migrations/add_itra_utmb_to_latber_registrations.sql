-- ==============================================================================
-- Migration SQL: Tambah 4 kolom opsional iTRA & UTMB pada latber_registrations
-- - username_itra
-- - id_itra
-- - username_utmb
-- - id_utmb
-- Aman dijalankan ulang (idempoten).
-- ==============================================================================

ALTER TABLE public.latber_registrations
  ADD COLUMN IF NOT EXISTS username_itra VARCHAR(100),
  ADD COLUMN IF NOT EXISTS id_itra VARCHAR(50),
  ADD COLUMN IF NOT EXISTS username_utmb VARCHAR(100),
  ADD COLUMN IF NOT EXISTS id_utmb VARCHAR(50);

-- Cek hasil migrasi
SELECT column_name, data_type, character_maximum_length, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'latber_registrations'
  AND column_name IN ('username_itra', 'id_itra', 'username_utmb', 'id_utmb')
ORDER BY column_name;
