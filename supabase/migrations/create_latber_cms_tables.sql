-- ==============================================================================
-- Migration SQL: Modul CMS Multi-Latber, Biaya Dinamis, Registrasi Bulk Excel
-- & Pembayaran Bertahap (Tahap 1: Transfer Manual + Gratis, Siap iPaymu QRIS)
-- ==============================================================================

-- 1. Tabel Master Event Multi-Latber
CREATE TABLE IF NOT EXISTS public.latber_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(100) NOT NULL UNIQUE,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  event_date TIMESTAMPTZ,
  registration_start TIMESTAMPTZ,
  registration_end TIMESTAMPTZ,
  location VARCHAR(255),
  banner_url TEXT,
  banner_bg_color VARCHAR(30) NOT NULL DEFAULT '#000000',
  banner_fit VARCHAR(20) NOT NULL DEFAULT 'contain'
    CHECK (banner_fit IN ('contain', 'cover')),
  detail_bg_url TEXT,
  sponsor_left_url TEXT,
  sponsor_right_url TEXT,
  accent_color VARCHAR(30) NOT NULL DEFAULT '#39ff14',
  size_chart_url TEXT,
  size_chart_male_url TEXT,
  size_chart_female_url TEXT,
  quota_latber INT DEFAULT NULL,
  quota_jersey INT DEFAULT NULL,
  admin_fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
  payment_mode VARCHAR(30) NOT NULL DEFAULT 'manual_transfer'
    CHECK (payment_mode IN ('manual_transfer', 'free', 'ipaymu')),
  manual_payment_info TEXT,
  manual_qris_url TEXT,
  whatsapp_contact VARCHAR(50),
  whatsapp_group_url TEXT,
  owner_event VARCHAR(50),
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_registration_open BOOLEAN NOT NULL DEFAULT true,
  auto_generate_bib BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel Aturan Biaya Dinamis 3 Komponen (tanpa tier promo bertanggal)
CREATE TABLE IF NOT EXISTS public.latber_pricing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  latber_event_id UUID NOT NULL REFERENCES public.latber_events(id) ON DELETE CASCADE,
  rule_type VARCHAR(30) NOT NULL
    CHECK (rule_type IN ('registration', 'jersey_type', 'jersey_size')),
  item_key VARCHAR(50) NOT NULL,
  label VARCHAR(100) NOT NULL,
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  bulk_discount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  variants JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (latber_event_id, rule_type, item_key)
);

-- 3. Tabel Transaksi Pembayaran (1 order menaungi 1 peserta individu atau >=5 peserta bulk)
CREATE TABLE IF NOT EXISTS public.latber_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  latber_event_id UUID NOT NULL REFERENCES public.latber_events(id) ON DELETE RESTRICT,
  order_id VARCHAR(80) NOT NULL UNIQUE,
  registration_mode VARCHAR(20) NOT NULL DEFAULT 'individu'
    CHECK (registration_mode IN ('individu', 'bulk')),
  pic_name VARCHAR(200),
  pic_whatsapp VARCHAR(30),
  community_name VARCHAR(200),
  participant_count INT NOT NULL DEFAULT 1,
  provider VARCHAR(30) NOT NULL DEFAULT 'manual'
    CHECK (provider IN ('manual', 'free', 'ipaymu')),
  amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  admin_fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
  gateway_fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_payment NUMERIC(12, 2) NOT NULL DEFAULT 0,
  payment_proof_url TEXT,
  txn_id VARCHAR(120),
  qr_string TEXT,
  qr_image_url TEXT,
  payment_link TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'waiting_verification', 'paid', 'rejected', 'free', 'expired', 'cancelled')),
  rejection_reason TEXT,
  expired_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Tabel Data Pendaftar Latber (snapshot biaya disimpan saat registrasi)
CREATE TABLE IF NOT EXISTS public.latber_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  latber_event_id UUID NOT NULL REFERENCES public.latber_events(id) ON DELETE RESTRICT,
  payment_id UUID NOT NULL REFERENCES public.latber_payments(id) ON DELETE CASCADE,
  order_id VARCHAR(80) NOT NULL,
  nama_lengkap VARCHAR(200) NOT NULL,
  nama_bib VARCHAR(50),
  no_bib VARCHAR(20),
  jenis_kelamin VARCHAR(20) NOT NULL
    CHECK (jenis_kelamin IN ('Laki-laki', 'Perempuan')),
  alamat TEXT NOT NULL,
  no_whatsapp VARCHAR(30) NOT NULL,
  username_itra VARCHAR(100),
  id_itra VARCHAR(50),
  username_utmb VARCHAR(100),
  id_utmb VARCHAR(50),
  registrasi_type VARCHAR(30) NOT NULL
    CHECK (registrasi_type IN ('latber', 'jersey_only', 'latber_jersey')),
  ukuran_jersey VARCHAR(50),
  jersey_type VARCHAR(30),
  jersey_variant VARCHAR(60),
  base_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  jersey_type_fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
  jersey_size_fee NUMERIC(12, 2) NOT NULL DEFAULT 0,
  bulk_discount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  payment_status VARCHAR(30) NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'waiting_verification', 'paid', 'rejected', 'free', 'expired', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indeks Performa
CREATE INDEX IF NOT EXISTS idx_latber_events_slug ON public.latber_events(slug);
CREATE INDEX IF NOT EXISTS idx_latber_events_active ON public.latber_events(is_active);
CREATE INDEX IF NOT EXISTS idx_latber_pricing_event ON public.latber_pricing_rules(latber_event_id);
CREATE INDEX IF NOT EXISTS idx_latber_payments_event ON public.latber_payments(latber_event_id);
CREATE INDEX IF NOT EXISTS idx_latber_payments_status ON public.latber_payments(status);
CREATE INDEX IF NOT EXISTS idx_latber_registrations_event ON public.latber_registrations(latber_event_id);
CREATE INDEX IF NOT EXISTS idx_latber_registrations_order ON public.latber_registrations(order_id);
CREATE INDEX IF NOT EXISTS idx_latber_registrations_payment ON public.latber_registrations(payment_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_latber_registrations_event_no_bib_unique
  ON public.latber_registrations (latber_event_id, no_bib)
  WHERE no_bib IS NOT NULL;

-- Aktifkan RLS (akses publik hanya membaca event aktif & pricing rules; semua write melalui service-role API)
ALTER TABLE public.latber_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.latber_pricing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.latber_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.latber_registrations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'latber_events' AND policyname = 'Public read active latber_events'
  ) THEN
    CREATE POLICY "Public read active latber_events"
      ON public.latber_events FOR SELECT USING (is_active = true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'latber_pricing_rules' AND policyname = 'Public read latber_pricing_rules'
  ) THEN
    CREATE POLICY "Public read latber_pricing_rules"
      ON public.latber_pricing_rules FOR SELECT USING (true);
  END IF;
END $$;

-- Storage bucket untuk bukti transfer manual (publik baca atau signed URL via service role)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'latber-payment-proofs',
  'latber-payment-proofs',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

-- Seed 1 contoh event Latber awal agar /latber langsung siap diuji (aman/idempoten)
INSERT INTO public.latber_events (
  slug,
  title,
  description,
  event_date,
  location,
  admin_fee,
  payment_mode,
  manual_payment_info,
  whatsapp_contact,
  is_active,
  is_registration_open
)
VALUES (
  'latber-pawitra-1',
  'Latber Pawitra #1',
  'Latihan bersama komunitas trail run Jiwandana. Pilih paket Latber saja, Jersey Only, atau bundling Latber + Jersey. Pendaftaran komunitas minimal 5 peserta melalui template Excel bebas biaya admin.',
  NOW() + INTERVAL '30 days',
  'Mojokerto, Jawa Timur',
  0,
  'manual_transfer',
  E'Bank BCA\nNo. Rek: 0000000000\nAtas Nama: Jiwandana Event Organizer\n(Mohon ubah nomor rekening ini melalui CMS /admin/latber)',
  '6285186151653',
  true,
  true
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.latber_pricing_rules (latber_event_id, rule_type, item_key, label, amount, bulk_discount, is_enabled, sort_order)
SELECT e.id, r.rule_type, r.item_key, r.label, r.amount, r.bulk_discount, true, r.sort_order
FROM public.latber_events e
CROSS JOIN (
  VALUES
    ('registration', 'latber', 'Latber', 50000, 10000, 1),
    ('registration', 'jersey_only', 'Jersey Only', 150000, 0, 2),
    ('registration', 'latber_jersey', 'Latber + Jersey', 185000, 5000, 3),
    ('jersey_type', 'short_sleeve', 'Short Sleeve', 0, 0, 1),
    ('jersey_type', 'long_sleeve', 'Long Sleeve', 20000, 0, 2),
    ('jersey_type', 'singlet', 'Singlet', 0, 0, 3),
    ('jersey_size', 'XS', 'XS', 0, 0, 1),
    ('jersey_size', 'S', 'S', 0, 0, 2),
    ('jersey_size', 'M', 'M', 0, 0, 3),
    ('jersey_size', 'L', 'L', 0, 0, 4),
    ('jersey_size', 'XL', 'XL', 0, 0, 5),
    ('jersey_size', 'CUSTOM', 'Custom (XXL-10XL)', 5000, 0, 6)
) AS r(rule_type, item_key, label, amount, bulk_discount, sort_order)
WHERE e.slug = 'latber-pawitra-1'
ON CONFLICT (latber_event_id, rule_type, item_key) DO NOTHING;
