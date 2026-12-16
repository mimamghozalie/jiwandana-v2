'use client';

import React from 'react';
import { Save } from 'lucide-react';
import {
  DEFAULT_LATBER_ACCENT_COLOR,
  DEFAULT_LATBER_BANNER_BG,
  LATBER_ACCENT_COLOR_PRESETS,
  LATBER_BANNER_BG_PRESETS,
  expandHexColor,
  getAccentContrastColors,
  normalizeAccentColor,
  normalizeBannerBgColor,
  normalizeBannerFit,
  type LatberBannerFit,
  type LatberEventRecord,
} from '@/lib/latberPricing';
import MediaFieldInput from '@/components/admin/media/MediaFieldInput';
import { toColorInputValue, toLocalDateTimeInput } from './types';

interface LatberInfoTabProps {
  event: LatberEventRecord;
  setEvent: React.Dispatch<React.SetStateAction<LatberEventRecord | null>>;
  saving: boolean;
  onSave: () => Promise<void>;
}

export default function LatberInfoTab({
  event,
  setEvent,
  saving,
  onSave,
}: LatberInfoTabProps) {
  return (
    <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-6 space-y-5 text-xs">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1">
          <label className="font-bold text-slate-300">Judul Event</label>
          <input
            value={event.title}
            onChange={(e) => setEvent({ ...event, title: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white outline-none focus:border-[#e9c176]"
          />
        </div>
        <div className="space-y-1">
          <label className="font-bold text-slate-300">Slug URL</label>
          <input
            value={event.slug}
            onChange={(e) => setEvent({ ...event, slug: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-[#e9c176] font-mono outline-none focus:border-[#e9c176]"
          />
        </div>
        <div className="space-y-1 md:col-span-2">
          <label className="font-bold text-slate-300">Deskripsi</label>
          <textarea
            rows={3}
            value={event.description || ''}
            onChange={(e) => setEvent({ ...event, description: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white outline-none focus:border-[#e9c176]"
          />
        </div>
        <div className="space-y-1">
          <label className="font-bold text-slate-300">Tanggal Pelaksanaan</label>
          <input
            type="datetime-local"
            value={toLocalDateTimeInput(event.event_date)}
            onChange={(e) =>
              setEvent({
                ...event,
                event_date: e.target.value ? new Date(e.target.value).toISOString() : null,
              })
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
          />
        </div>
        <div className="space-y-1">
          <label className="font-bold text-slate-300">Lokasi</label>
          <input
            value={event.location || ''}
            onChange={(e) => setEvent({ ...event, location: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
          />
        </div>
        <div className="space-y-1">
          <label className="font-bold text-slate-300">Buka Pendaftaran</label>
          <input
            type="datetime-local"
            value={toLocalDateTimeInput(event.registration_start)}
            onChange={(e) =>
              setEvent({
                ...event,
                registration_start: e.target.value ? new Date(e.target.value).toISOString() : null,
              })
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
          />
        </div>
        <div className="space-y-1">
          <label className="font-bold text-slate-300">Tutup Pendaftaran</label>
          <input
            type="datetime-local"
            value={toLocalDateTimeInput(event.registration_end)}
            onChange={(e) =>
              setEvent({
                ...event,
                registration_end: e.target.value ? new Date(e.target.value).toISOString() : null,
              })
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
          />
        </div>
        <div className="space-y-1">
          <label className="font-bold text-slate-300">Kuota Latber (kosong = tak terbatas)</label>
          <input
            type="number"
            min={0}
            value={event.quota_latber ?? ''}
            onChange={(e) =>
              setEvent({ ...event, quota_latber: e.target.value === '' ? null : Number(e.target.value) })
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none"
          />
        </div>
        <div className="space-y-1">
          <label className="font-bold text-slate-300">Kuota PO Jersey (kosong = tak terbatas)</label>
          <input
            type="number"
            min={0}
            value={event.quota_jersey ?? ''}
            onChange={(e) =>
              setEvent({ ...event, quota_jersey: e.target.value === '' ? null : Number(e.target.value) })
            }
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none"
          />
        </div>
        <div className="space-y-1">
          <label className="font-bold text-slate-300">Mode Pembayaran</label>
          <select
            value={event.payment_mode}
            onChange={(e) => setEvent({ ...event, payment_mode: e.target.value as any })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
          >
            <option value="manual_transfer">Transfer Manual (+ Upload Bukti)</option>
            <option value="free">Gratis (Rp 0)</option>
            <option value="ipaymu">iPaymu QRIS (Tahap 2)</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="font-bold text-slate-300">No. WhatsApp Panitia (Konfirmasi Peserta)</label>
          <input
            value={event.whatsapp_contact || ''}
            onChange={(e) => setEvent({ ...event, whatsapp_contact: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none"
          />
        </div>
        <div className="space-y-1 md:col-span-2">
          <label className="font-bold text-slate-300">
            No. WA Owner Event (Khusus Sponsorship)
          </label>
          <input
            value={event.owner_event || ''}
            onChange={(e) => setEvent({ ...event, owner_event: e.target.value })}
            placeholder="Contoh: 081234567890 (kosong = otomatis pakai WA panitia)"
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none focus:border-[#e9c176]"
          />
          <p className="text-[11px] text-slate-400">
            Dipakai sebagai tujuan WhatsApp saat sponsor memilih paket di popup <strong>Open Slot Sponsorship</strong> pada halaman <span className="font-mono text-slate-300">/latber/{event.slug}</span>.
          </p>
        </div>
        <div className="space-y-1 md:col-span-2">
          <label className="font-bold text-slate-300">
            Link Grup WhatsApp Peserta (Opsional)
          </label>
          <input
            type="url"
            value={event.whatsapp_group_url || ''}
            onChange={(e) => setEvent({ ...event, whatsapp_group_url: e.target.value })}
            placeholder="https://chat.whatsapp.com/..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none focus:border-[#e9c176]"
          />
          <p className="text-[11px] text-slate-400">
            Otomatis disertakan pada template pesan WA konfirmasi status <strong>paid</strong> (Individu, Jersey Only, &amp; Bulk/Komunitas).
          </p>
        </div>
        <div className="space-y-1 md:col-span-2">
          <label className="font-bold text-slate-300">Info Rekening Transfer Manual</label>
          <textarea
            rows={4}
            value={event.manual_payment_info || ''}
            onChange={(e) => setEvent({ ...event, manual_payment_info: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
          />
        </div>
        <div className="space-y-1">
          <MediaFieldInput
            label="URL Banner / Logo Event (opsional)"
            value={event.banner_url || ''}
            onChange={(url) => setEvent({ ...event, banner_url: url })}
            placeholder="https://... atau pilih dari Media Library"
          />
        </div>
        <div className="space-y-3">
          <MediaFieldInput
            label="Size Chart Laki-laki (opsional)"
            value={event.size_chart_male_url || ''}
            onChange={(url) => setEvent({ ...event, size_chart_male_url: url })}
            placeholder="Pilih / upload size chart laki-laki"
            modalTitle="Pilih Size Chart Laki-laki"
          />
          <MediaFieldInput
            label="Size Chart Perempuan (opsional)"
            value={event.size_chart_female_url || ''}
            onChange={(url) => setEvent({ ...event, size_chart_female_url: url })}
            placeholder="Pilih / upload size chart perempuan"
            modalTitle="Pilih Size Chart Perempuan"
          />
          <MediaFieldInput
            label="URL Size Chart Umum / Fallback (opsional)"
            value={event.size_chart_url || ''}
            onChange={(url) => setEvent({ ...event, size_chart_url: url })}
            placeholder="Dipakai jika size chart gender kosong"
            modalTitle="Pilih Size Chart Umum"
          />
          <MediaFieldInput
            label="URL QRIS Statis (opsional)"
            value={event.manual_qris_url || ''}
            onChange={(url) => setEvent({ ...event, manual_qris_url: url })}
            placeholder="URL QRIS Statis"
          />
        </div>
        <div className="md:col-span-2 rounded-2xl bg-black/30 border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h4 className="font-sans text-xs font-bold text-white">
                Banner Sponsor PNG Pojok Atas (Halaman Detail)
              </h4>
              <p className="text-[11px] text-slate-400">
                Opsional. Ditampilkan tanpa kotak background di pojok kiri atas &amp; kanan atas halaman{' '}
                <span className="font-mono text-slate-300">/latber/{event.slug}</span>.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <MediaFieldInput
              label="Sponsor Pojok Kiri Atas (PNG)"
              value={event.sponsor_left_url || ''}
              onChange={(url) => setEvent({ ...event, sponsor_left_url: url })}
              placeholder="Pilih / upload logo sponsor kiri"
              modalTitle="Pilih Banner Sponsor Kiri Atas"
            />
            <MediaFieldInput
              label="Sponsor Pojok Kanan Atas (PNG)"
              value={event.sponsor_right_url || ''}
              onChange={(url) => setEvent({ ...event, sponsor_right_url: url })}
              placeholder="Pilih / upload logo sponsor kanan"
              modalTitle="Pilih Banner Sponsor Kanan Atas"
            />
          </div>
        </div>
        <div className="md:col-span-2 rounded-2xl bg-black/30 border border-white/10 p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="font-bold text-slate-300 block">Warna Background Banner</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={toColorInputValue(event.banner_bg_color)}
                  onChange={(e) => setEvent({ ...event, banner_bg_color: e.target.value })}
                  className="w-11 h-10 rounded-lg bg-transparent border border-white/20 cursor-pointer shrink-0 p-0.5"
                  title="Pilih warna background banner"
                />
                <input
                  value={event.banner_bg_color ?? DEFAULT_LATBER_BANNER_BG}
                  onChange={(e) => setEvent({ ...event, banner_bg_color: e.target.value })}
                  placeholder="#000000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none focus:border-[#e9c176]"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {LATBER_BANNER_BG_PRESETS.map((preset) => {
                  const active = normalizeBannerBgColor(event.banner_bg_color) === preset.hex;
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() => setEvent({ ...event, banner_bg_color: preset.hex })}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-all ${
                        active
                          ? 'border-[#e9c176] bg-[#e9c176]/15 text-[#e9c176]'
                          : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: preset.hex }}
                      />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label className="font-bold text-slate-300 block">Mode Tampilan Banner</label>
              <select
                value={normalizeBannerFit(event.banner_fit)}
                onChange={(e) =>
                  setEvent({ ...event, banner_fit: e.target.value as LatberBannerFit })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white outline-none focus:border-[#e9c176]"
              >
                <option value="contain">Logo / Utuh (contain)</option>
                <option value="cover">Foto Penuh (cover)</option>
              </select>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Warna background hanya diterapkan pada kotak gambar banner di halaman{' '}
                <span className="font-mono text-slate-300">/latber</span> dan{' '}
                <span className="font-mono text-slate-300">/latber/{event.slug}</span>.
              </p>
            </div>
          </div>

          {/* Live Preview Card */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-semibold text-slate-300">Live Preview Kotak Banner</span>
              <span className="font-mono">
                {normalizeBannerBgColor(event.banner_bg_color)} • {normalizeBannerFit(event.banner_fit)}
              </span>
            </div>
            {(() => {
              const previewBg = normalizeBannerBgColor(event.banner_bg_color);
              const previewFit = normalizeBannerFit(event.banner_fit);
              return (
                <div
                  className={`w-full h-44 sm:h-52 rounded-2xl border border-white/15 overflow-hidden ${
                    previewFit === 'contain' ? 'flex items-center justify-center p-5 sm:p-6' : ''
                  }`}
                  style={{ backgroundColor: previewBg }}
                >
                  {event.banner_url?.trim() ? (
                    <img
                      src={event.banner_url.trim()}
                      alt={event.title}
                      className={
                        previewFit === 'contain'
                          ? 'max-w-full max-h-full object-contain'
                          : 'w-full h-full object-cover'
                      }
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                      Isi URL Banner untuk melihat preview gambar di atas warna {previewBg}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>

        <div className="md:col-span-2 rounded-2xl bg-black/30 border border-white/10 p-4 space-y-3">
          <MediaFieldInput
            label="URL Background Halaman Detail Event (opsional)"
            value={event.detail_bg_url || ''}
            onChange={(url) => setEvent({ ...event, detail_bg_url: url })}
            placeholder="https://... (contoh: /assets/latber-hero-bg.webp)"
            hint={`Terpisah dari URL Banner Event. Gambar ini mengisi penuh background halaman /latber/${event.slug} dengan overlay gelap agar konten tetap mudah dibaca.`}
            modalTitle="Pilih Background Halaman Detail"
          />

          {event.detail_bg_url?.trim() && (
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-slate-300 block">
                Preview Background Full Halaman (dengan overlay)
              </span>
              <div className="relative w-full h-36 sm:h-44 rounded-2xl border border-white/15 overflow-hidden bg-[#0d1c32]">
                <img
                  src={event.detail_bg_url.trim()}
                  alt={`Background ${event.title}`}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-[#0d1c32]/75 via-[#0d1c32]/45 to-[#06111e]/80" />
                <div className="relative z-10 h-full flex flex-col items-center justify-center text-center px-4">
                  <span className="text-xs font-bold text-white drop-shadow">{event.title}</span>
                  <span className="mt-1 px-3 py-1 rounded-lg bg-white/95 text-[10px] font-semibold text-slate-800 shadow">
                    Area Form Pendaftaran
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="md:col-span-2 rounded-2xl bg-black/30 border border-white/10 p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <div className="space-y-2">
              <label className="font-bold text-slate-300 block">
                Warna Aksen Tombol &amp; Pilihan Aktif
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={expandHexColor(event.accent_color, DEFAULT_LATBER_ACCENT_COLOR)}
                  onChange={(e) => setEvent({ ...event, accent_color: e.target.value })}
                  className="w-11 h-10 rounded-lg bg-transparent border border-white/20 cursor-pointer shrink-0 p-0.5"
                  title="Pilih warna aksen tombol"
                />
                <input
                  value={event.accent_color ?? DEFAULT_LATBER_ACCENT_COLOR}
                  onChange={(e) => setEvent({ ...event, accent_color: e.target.value })}
                  placeholder="#39ff14"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none focus:border-[#e9c176]"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {LATBER_ACCENT_COLOR_PRESETS.map((preset) => {
                  const active = normalizeAccentColor(event.accent_color) === preset.hex;
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() => setEvent({ ...event, accent_color: preset.hex })}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-all ${
                        active
                          ? 'border-[#e9c176] bg-[#e9c176]/15 text-[#e9c176]'
                          : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: preset.hex }}
                      />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {(() => {
              const accent = getAccentContrastColors(event.accent_color);
              return (
                <div className="space-y-2">
                  <span className="font-bold text-slate-300 block">Preview Tombol &amp; Paket Aktif</span>
                  <div className="rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 p-3.5 space-y-2.5">
                    <div
                      className="rounded-xl p-3 border text-left"
                      style={{
                        backgroundColor: accent.bg,
                        borderColor: accent.bg,
                        color: accent.text,
                        boxShadow: accent.glowShadow,
                        textShadow: accent.textShadow,
                      }}
                    >
                      <div className="text-xs font-extrabold">Latber (Aktif)</div>
                      <div className="text-sm font-black font-mono">Rp 70.000</div>
                      <div className="text-[10px]" style={{ color: accent.subText }}>
                        Teks putih + lightning glow dinamis
                      </div>
                    </div>
                    <div
                      className="w-full py-2 px-3 rounded-xl text-center text-xs font-black"
                      style={{
                        backgroundColor: accent.bg,
                        color: accent.text,
                        boxShadow: accent.glowShadow,
                        textShadow: accent.textShadow,
                      }}
                    >
                      Daftar &amp; Lihat Instruksi Pembayaran
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-5 pt-2 border-t border-white/10">
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={event.is_active}
            onChange={(e) => setEvent({ ...event, is_active: e.target.checked })}
            className="w-4 h-4 accent-[#e9c176]"
          />
          <span className="font-semibold text-white">Event Aktif (tampil di /latber)</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={event.is_registration_open}
            onChange={(e) => setEvent({ ...event, is_registration_open: e.target.checked })}
            className="w-4 h-4 accent-emerald-500"
          />
          <span className="font-semibold text-white">Pendaftaran Dibuka</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={event.auto_generate_bib !== false}
            onChange={(e) => setEvent({ ...event, auto_generate_bib: e.target.checked })}
            className="w-4 h-4 accent-emerald-500"
          />
          <span className="font-semibold text-white">
            Auto-Generate No. BIB saat Lunas (<span className="font-mono text-emerald-300">M-00001 / F-00001</span>)
          </span>
        </label>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-[#e9c176] hover:bg-[#f0cf8b] text-[#0d1c32] font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Menyimpan...' : 'Simpan Info Event'}</span>
        </button>
      </div>
    </div>
  );
}
