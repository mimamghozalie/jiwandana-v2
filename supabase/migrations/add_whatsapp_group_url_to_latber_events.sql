-- ==============================================================================
-- Migration SQL: Tambah kolom Link Grup WhatsApp Peserta pada latber_events
-- Digunakan pada template pesan WhatsApp konfirmasi status 'paid' (valid/lunas).
-- ==============================================================================

ALTER TABLE public.latber_events
  ADD COLUMN IF NOT EXISTS whatsapp_group_url TEXT;
