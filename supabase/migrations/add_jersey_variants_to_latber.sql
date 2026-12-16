-- ==============================================================================
-- Migration SQL: Tambah dukungan varian visual jersey (mis. GREEN, BLUE) per jenis
-- - latber_pricing_rules.variants (JSONB): daftar [{ key, label, image_url }]
-- - latber_registrations.jersey_variant (VARCHAR(60)): varian yang dipilih peserta
-- Aman dijalankan ulang (idempoten).
-- ==============================================================================

ALTER TABLE public.latber_pricing_rules
  ADD COLUMN IF NOT EXISTS variants JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.latber_registrations
  ADD COLUMN IF NOT EXISTS jersey_variant VARCHAR(60);

-- Cek hasil migrasi
SELECT table_name, column_name, data_type, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (
    (table_name = 'latber_pricing_rules' AND column_name = 'variants')
    OR (table_name = 'latber_registrations' AND column_name = 'jersey_variant')
  )
ORDER BY table_name, column_name;
