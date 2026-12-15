-- ==============================================================================
-- Migration SQL: Tambahan style banner dinamis per event pada latber_events
-- 1. banner_bg_color : warna background hex untuk area banner (default #000000 hitam)
-- 2. banner_fit      : mode tampil gambar ('contain' untuk logo utuh | 'cover' untuk foto penuh)
-- ==============================================================================

ALTER TABLE public.latber_events
  ADD COLUMN IF NOT EXISTS banner_bg_color VARCHAR(30) NOT NULL DEFAULT '#000000',
  ADD COLUMN IF NOT EXISTS banner_fit VARCHAR(20) NOT NULL DEFAULT 'contain';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'latber_events_banner_fit_check'
  ) THEN
    ALTER TABLE public.latber_events
      ADD CONSTRAINT latber_events_banner_fit_check
      CHECK (banner_fit IN ('contain', 'cover'));
  END IF;
END $$;

-- Verifikasi kolom
SELECT slug, title, banner_bg_color, banner_fit
FROM public.latber_events
ORDER BY created_at DESC;
