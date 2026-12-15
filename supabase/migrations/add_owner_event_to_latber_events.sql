-- ==============================================================================
-- Migration SQL: Tambah kolom owner_event pada tabel latber_events
-- Menyimpan nomor WhatsApp pemilik event (khusus tujuan CTA Sponsorship).
-- Jika kosong, halaman /latber/[slug] otomatis fallback ke whatsapp_contact.
-- Aman dijalankan ulang (idempoten).
-- ==============================================================================

ALTER TABLE public.latber_events
  ADD COLUMN IF NOT EXISTS owner_event VARCHAR(50);

-- Cek hasil migrasi
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'latber_events'
  AND column_name = 'owner_event';
