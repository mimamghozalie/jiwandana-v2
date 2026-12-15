-- ==============================================================================
-- Migration SQL: Tambah dukungan Custom Size Jersey (XXL s/d 10XL) pada modul Latber
-- - Perlebar kolom latber_registrations.ukuran_jersey dari VARCHAR(10) ke VARCHAR(50)
-- - Tambah/perbarui pricing rule 'CUSTOM' (Rp 5.000 per tingkat XL di atas XL)
-- - Nonaktifkan baris ukuran 'XXL' lama karena XXL sekarang masuk ke dalam opsi Custom
-- ==============================================================================

ALTER TABLE public.latber_registrations
  ALTER COLUMN ukuran_jersey TYPE VARCHAR(50);

INSERT INTO public.latber_pricing_rules (
  latber_event_id,
  rule_type,
  item_key,
  label,
  amount,
  is_enabled,
  sort_order
)
SELECT
  e.id,
  'jersey_size',
  'CUSTOM',
  'Custom (XXL-10XL)',
  5000,
  true,
  6
FROM public.latber_events e
ON CONFLICT (latber_event_id, rule_type, item_key) DO NOTHING;

UPDATE public.latber_pricing_rules
SET is_enabled = false, updated_at = NOW()
WHERE rule_type = 'jersey_size'
  AND item_key = 'XXL';

-- Cek hasil migrasi
SELECT column_name, data_type, character_maximum_length
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'latber_registrations'
  AND column_name = 'ukuran_jersey';

SELECT e.slug, r.item_key, r.label, r.amount, r.is_enabled, r.sort_order
FROM public.latber_pricing_rules r
JOIN public.latber_events e ON e.id = r.latber_event_id
WHERE r.rule_type = 'jersey_size'
  AND r.item_key = 'CUSTOM'
ORDER BY e.slug;
