-- ==============================================================================
-- Migration SQL: Tambah kolom nama_bib pada tabel latber_registrations
-- Menyimpan nama yang dicetak pada BIB number peserta (opsional).
-- Aman dijalankan ulang (idempoten).
-- ==============================================================================

ALTER TABLE public.latber_registrations
  ADD COLUMN IF NOT EXISTS nama_bib VARCHAR(50);

-- Cek hasil migrasi
SELECT column_name, data_type, character_maximum_length, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'latber_registrations'
  AND column_name = 'nama_bib';
