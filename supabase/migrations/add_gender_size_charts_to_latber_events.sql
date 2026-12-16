-- ==============================================================================
-- Migration SQL: Tambah Kolom Size Chart Laki-laki & Perempuan pada latber_events
-- Kolom lama `size_chart_url` tetap dipertahankan sebagai fallback untuk event lama.
-- ==============================================================================

ALTER TABLE public.latber_events
  ADD COLUMN IF NOT EXISTS size_chart_male_url TEXT,
  ADD COLUMN IF NOT EXISTS size_chart_female_url TEXT;
