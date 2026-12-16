-- ==============================================================================
-- Migration SQL: Opsi Auto-Generate No. BIB Berurutan (M-00001 & F-00001)
-- per event Latber saat status pembayaran lunas (paid) atau event gratis (free).
-- - Khusus paket 'latber' dan 'latber_jersey' (melewati 'jersey_only').
-- - Nomor urut unik & reset mulai 00001 pada setiap event Latber.
-- - Memakai pg_advisory_xact_lock agar aman dari race condition.
-- ==============================================================================

-- 1. Tambah opsi auto_generate_bib pada latber_events
ALTER TABLE public.latber_events
  ADD COLUMN IF NOT EXISTS auto_generate_bib BOOLEAN NOT NULL DEFAULT true;

-- 2. Tambah kolom no_bib (nullable) pada latber_registrations
ALTER TABLE public.latber_registrations
  ADD COLUMN IF NOT EXISTS no_bib VARCHAR(20);

-- 3. Unik per event (dua event berbeda boleh sama-sama punya M-00001 & F-00001)
CREATE UNIQUE INDEX IF NOT EXISTS idx_latber_registrations_event_no_bib_unique
  ON public.latber_registrations (latber_event_id, no_bib)
  WHERE no_bib IS NOT NULL;

-- 4. Fungsi RPC atomic untuk generate No. BIB per gender dalam 1 transaksi payment
CREATE OR REPLACE FUNCTION public.assign_latber_bibs_for_payment(
  p_event_id UUID,
  p_payment_id UUID
)
RETURNS TABLE (
  id UUID,
  nama_lengkap VARCHAR(200),
  jenis_kelamin VARCHAR(20),
  no_bib VARCHAR(20)
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_max_m INT := 0;
  v_max_f INT := 0;
  v_rec RECORD;
  v_next_bib VARCHAR(20);
BEGIN
  -- Kunci transaksi per event agar 2 request bersamaan tidak menghasilkan BIB ganda
  PERFORM pg_advisory_xact_lock(hashtext(p_event_id::text || ':latber_bib'));

  -- Ambil nomor urut terbesar yang sudah terpakai untuk masing-masing gender di event ini
  SELECT COALESCE(MAX(SUBSTRING(r.no_bib FROM 3)::INT), 0)
    INTO v_max_m
    FROM public.latber_registrations r
   WHERE r.latber_event_id = p_event_id
     AND r.no_bib ~ '^M-[0-9]+$';

  SELECT COALESCE(MAX(SUBSTRING(r.no_bib FROM 3)::INT), 0)
    INTO v_max_f
    FROM public.latber_registrations r
   WHERE r.latber_event_id = p_event_id
     AND r.no_bib ~ '^F-[0-9]+$';

  -- Berikan No. BIB berurutan untuk peserta yang belum punya BIB (skip jersey_only)
  FOR v_rec IN
    SELECT r.id, r.nama_lengkap, r.jenis_kelamin
      FROM public.latber_registrations r
     WHERE r.latber_event_id = p_event_id
       AND r.payment_id = p_payment_id
       AND r.no_bib IS NULL
       AND r.registrasi_type IN ('latber', 'latber_jersey')
     ORDER BY r.created_at ASC, r.id ASC
  LOOP
    IF v_rec.jenis_kelamin = 'Perempuan' THEN
      v_max_f := v_max_f + 1;
      v_next_bib := 'F-' || CASE
        WHEN v_max_f >= 100000 THEN v_max_f::TEXT
        ELSE LPAD(v_max_f::TEXT, 5, '0')
      END;
    ELSE
      v_max_m := v_max_m + 1;
      v_next_bib := 'M-' || CASE
        WHEN v_max_m >= 100000 THEN v_max_m::TEXT
        ELSE LPAD(v_max_m::TEXT, 5, '0')
      END;
    END IF;

    UPDATE public.latber_registrations r
       SET no_bib = v_next_bib,
           updated_at = NOW()
     WHERE r.id = v_rec.id;

    id := v_rec.id;
    nama_lengkap := v_rec.nama_lengkap;
    jenis_kelamin := v_rec.jenis_kelamin;
    no_bib := v_next_bib;
    RETURN NEXT;
  END LOOP;
END;
$$;

-- Batasi eksekusi RPC hanya untuk service_role (API server)
REVOKE ALL ON FUNCTION public.assign_latber_bibs_for_payment(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_latber_bibs_for_payment(UUID, UUID) TO service_role;
