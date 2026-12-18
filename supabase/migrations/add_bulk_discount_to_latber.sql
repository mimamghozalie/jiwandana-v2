-- ==============================================================================
-- Migration SQL: Diskon Otomatis Pendaftaran Kelompok / Bulk per Event Latber
-- Default:
--   - latber        : Rp 10.000 / peserta
--   - latber_jersey : Rp 5.000 / peserta
--   - jersey_only   : Rp 0
-- Hanya berlaku untuk pendaftaran kelompok baru (payment_mode <> 'free').
-- Order bulk lama di DB tidak diubah otomatis.
-- ==============================================================================

-- 1. Tambah kolom bulk_discount pada aturan harga (dipakai di rule_type = 'registration')
ALTER TABLE public.latber_pricing_rules
  ADD COLUMN IF NOT EXISTS bulk_discount NUMERIC(12, 2) NOT NULL DEFAULT 0;

-- 2. Set default diskon bulk untuk event yang sudah ada
UPDATE public.latber_pricing_rules
   SET bulk_discount = 10000
 WHERE rule_type = 'registration'
   AND item_key = 'latber';

UPDATE public.latber_pricing_rules
   SET bulk_discount = 5000
 WHERE rule_type = 'registration'
   AND item_key = 'latber_jersey';

-- 3. Tambah snapshot bulk_discount per peserta pada latber_registrations
ALTER TABLE public.latber_registrations
  ADD COLUMN IF NOT EXISTS bulk_discount NUMERIC(12, 2) NOT NULL DEFAULT 0;
