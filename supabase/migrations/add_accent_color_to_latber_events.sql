-- ==============================================================================
-- Migration SQL: Tambah kolom accent_color pada tabel latber_events
-- Digunakan sebagai warna aksen dinamis tombol aktif, pilihan paket/opsi,
-- dan tombol submit pada halaman /latber/[slug].
-- Default: '#39ff14' (Hijau Neon). Aman dijalankan ulang (idempoten).
-- ==============================================================================

ALTER TABLE public.latber_events
  ADD COLUMN IF NOT EXISTS accent_color VARCHAR(30) NOT NULL DEFAULT '#39ff14';

-- Cek hasil migrasi
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'latber_events'
  AND column_name = 'accent_color';
