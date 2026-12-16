'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  Activity,
  Plus,
  ExternalLink,
  Settings,
  Copy,
  Trash2,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Users,
  Shirt,
  Wallet,
  Clock,
  X,
} from 'lucide-react';
import {
  DEFAULT_LATBER_ACCENT_COLOR,
  DEFAULT_LATBER_BANNER_BG,
  LATBER_ACCENT_COLOR_PRESETS,
  LATBER_BANNER_BG_PRESETS,
  expandHexColor,
  formatRupiah,
  normalizeAccentColor,
  normalizeBannerBgColor,
  normalizeBannerFit,
  slugifyLatberTitle,
  type LatberBannerFit,
  type LatberPaymentMode,
} from '@/lib/latberPricing';
import MediaFieldInput from '@/components/admin/media/MediaFieldInput';

interface AdminLatberItem {
  id: string;
  slug: string;
  title: string;
  location: string | null;
  event_date: string | null;
  banner_url?: string | null;
  banner_bg_color?: string | null;
  banner_fit?: LatberBannerFit | null;
  detail_bg_url?: string | null;
  sponsor_left_url?: string | null;
  sponsor_right_url?: string | null;
  size_chart_male_url?: string | null;
  size_chart_female_url?: string | null;
  accent_color?: string | null;
  owner_event?: string | null;
  payment_mode: LatberPaymentMode;
  admin_fee: number;
  is_active: boolean;
  is_registration_open: boolean;
  auto_generate_bib?: boolean;
  stats: {
    total_registrations: number;
    paid_registrations: number;
    waiting_verification_orders: number;
    paid_revenue: number;
    jersey_po_paid: number;
  };
}

export default function AdminLatberListClient() {
  const [events, setEvents] = useState<AdminLatberItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [formDate, setFormDate] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formPaymentMode, setFormPaymentMode] = useState<LatberPaymentMode>('manual_transfer');
  const [formAdminFee, setFormAdminFee] = useState('0');
  const [formManualInfo, setFormManualInfo] = useState(
    'Bank BCA\nNo. Rek: 0000000000\nAtas Nama: Jiwandana Event Organizer'
  );
  const [formWa, setFormWa] = useState('6285186151653');
  const [formWaGroupUrl, setFormWaGroupUrl] = useState('');
  const [formOwnerEvent, setFormOwnerEvent] = useState('');
  const [formBannerUrl, setFormBannerUrl] = useState('');
  const [formBannerBgColor, setFormBannerBgColor] = useState(DEFAULT_LATBER_BANNER_BG);
  const [formBannerFit, setFormBannerFit] = useState<LatberBannerFit>('contain');
  const [formDetailBgUrl, setFormDetailBgUrl] = useState('');
  const [formSponsorLeftUrl, setFormSponsorLeftUrl] = useState('');
  const [formSponsorRightUrl, setFormSponsorRightUrl] = useState('');
  const [formSizeChartMaleUrl, setFormSizeChartMaleUrl] = useState('');
  const [formSizeChartFemaleUrl, setFormSizeChartFemaleUrl] = useState('');
  const [formAccentColor, setFormAccentColor] = useState(DEFAULT_LATBER_ACCENT_COLOR);
  const [formAutoGenerateBib, setFormAutoGenerateBib] = useState(true);

  const toColorInputValue = (raw: string) => {
    const normalized = normalizeBannerBgColor(raw);
    if (normalized.length === 4) {
      return `#${normalized[1]}${normalized[1]}${normalized[2]}${normalized[2]}${normalized[3]}${normalized[3]}`;
    }
    return normalized;
  };

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 4000);
  };

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/latber', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal memuat daftar Latber.');
      }
      setEvents(json.data || []);
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal memuat daftar Latber.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const totals = useMemo(() => {
    return events.reduce(
      (acc, ev) => {
        acc.active += ev.is_active ? 1 : 0;
        acc.registrations += ev.stats.total_registrations;
        acc.paid += ev.stats.paid_registrations;
        acc.waiting += ev.stats.waiting_verification_orders;
        acc.revenue += ev.stats.paid_revenue;
        acc.jersey += ev.stats.jersey_po_paid;
        return acc;
      },
      { active: 0, registrations: 0, paid: 0, waiting: 0, revenue: 0, jersey: 0 }
    );
  }, [events]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    setCreating(true);
    try {
      const res = await fetch('/api/admin/latber', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formTitle.trim(),
          slug: formSlug.trim() || slugifyLatberTitle(formTitle),
          event_date: formDate ? new Date(formDate).toISOString() : null,
          location: formLocation.trim() || null,
          payment_mode: formPaymentMode,
          admin_fee: Number(formAdminFee) || 0,
          manual_payment_info: formManualInfo.trim() || null,
          whatsapp_contact: formWa.trim() || null,
          whatsapp_group_url: formWaGroupUrl.trim() || null,
          owner_event: formOwnerEvent.trim() || null,
          banner_url: formBannerUrl.trim() || null,
          banner_bg_color: normalizeBannerBgColor(formBannerBgColor),
          banner_fit: normalizeBannerFit(formBannerFit),
          detail_bg_url: formDetailBgUrl.trim() || null,
          sponsor_left_url: formSponsorLeftUrl.trim() || null,
          sponsor_right_url: formSponsorRightUrl.trim() || null,
          size_chart_male_url: formSizeChartMaleUrl.trim() || null,
          size_chart_female_url: formSizeChartFemaleUrl.trim() || null,
          accent_color: normalizeAccentColor(formAccentColor),
          is_active: true,
          is_registration_open: true,
          auto_generate_bib: formAutoGenerateBib,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal membuat event.');
      }
      showToast('success', 'Event Latber baru berhasil dibuat beserta aturan biaya default.');
      setShowCreateModal(false);
      setFormTitle('');
      setFormSlug('');
      setSlugTouched(false);
      setFormDate('');
      setFormLocation('');
      setFormAdminFee('0');
      setFormBannerUrl('');
      setFormBannerBgColor(DEFAULT_LATBER_BANNER_BG);
      setFormBannerFit('contain');
      setFormDetailBgUrl('');
      setFormSponsorLeftUrl('');
      setFormSponsorRightUrl('');
      setFormSizeChartMaleUrl('');
      setFormSizeChartFemaleUrl('');
      setFormAccentColor(DEFAULT_LATBER_ACCENT_COLOR);
      setFormAutoGenerateBib(true);
      setFormWaGroupUrl('');
      setFormOwnerEvent('');
      fetchEvents();
    } catch (err: any) {
      showToast('error', err.message || 'Gagal membuat event.');
    } finally {
      setCreating(false);
    }
  };

  const handleDuplicate = async (ev: AdminLatberItem) => {
    try {
      const res = await fetch('/api/admin/latber', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ duplicate_from_id: ev.id, title: `${ev.title} (Copy)` }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);
      showToast('success', `Berhasil menduplikasi "${ev.title}" (status nonaktif sementara).`);
      fetchEvents();
    } catch (err: any) {
      showToast('error', err.message || 'Gagal menduplikasi event.');
    }
  };

  const handleDelete = async (ev: AdminLatberItem) => {
    if (!confirm(`Hapus event "${ev.title}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    try {
      const res = await fetch(`/api/admin/latber/${ev.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);
      showToast('success', json.message || 'Event dihapus.');
      fetchEvents();
    } catch (err: any) {
      showToast('error', err.message || 'Gagal menghapus event.');
    }
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#e9c176]/15 border border-[#e9c176]/30 text-[#e9c176] text-[11px] font-bold uppercase tracking-wider mb-2">
            <Activity className="w-3.5 h-3.5" />
            <span>CMS Multi-Latber</span>
          </div>
          <h1 className="font-sans text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Kelola Event Latber
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Buat multi-seri Latber, atur biaya dinamis (Latber / Jersey / Tipe / Ukuran), verifikasi bukti transfer manual, dan pantau rombongan Excel.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={fetchEvents}
            disabled={loading}
            className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 text-xs font-semibold flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2.5 rounded-xl bg-[#e9c176] hover:bg-[#f0cf8b] text-[#0d1c32] text-xs font-extrabold flex items-center gap-2 shadow-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Latber</span>
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
            toast.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-200 text-xs font-semibold flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl bg-[#0d1c32]/80 border border-white/10 p-4">
          <div className="text-[11px] text-slate-400 flex items-center justify-between mb-1">
            <span>Event Aktif</span>
            <Activity className="w-4 h-4 text-[#e9c176]" />
          </div>
          <div className="text-2xl font-bold font-mono text-white">{totals.active}</div>
        </div>
        <div className="rounded-2xl bg-[#0d1c32]/80 border border-white/10 p-4">
          <div className="text-[11px] text-slate-400 flex items-center justify-between mb-1">
            <span>Total Pendaftar</span>
            <Users className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-sky-300">{totals.registrations}</div>
        </div>
        <div className="rounded-2xl bg-[#0d1c32]/80 border border-white/10 p-4">
          <div className="text-[11px] text-slate-400 flex items-center justify-between mb-1">
            <span>Menunggu Cek</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-amber-300">{totals.waiting}</div>
        </div>
        <div className="rounded-2xl bg-[#0d1c32]/80 border border-white/10 p-4">
          <div className="text-[11px] text-slate-400 flex items-center justify-between mb-1">
            <span>PO Jersey Lunas</span>
            <Shirt className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-cyan-300">{totals.jersey}</div>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-2xl bg-[#0d1c32]/80 border border-emerald-500/25 p-4">
          <div className="text-[11px] text-slate-400 flex items-center justify-between mb-1">
            <span>Pendapatan Lunas</span>
            <Wallet className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-lg font-bold font-mono text-emerald-300">
            {formatRupiah(totals.revenue)}
          </div>
        </div>
      </div>

      {/* Daftar Event */}
      <div className="rounded-3xl bg-[#0c1829] border border-white/10 overflow-hidden shadow-xl">
        {loading ? (
          <div className="p-14 flex items-center justify-center gap-2 text-xs text-slate-400">
            <RefreshCw className="w-5 h-5 text-[#e9c176] animate-spin" />
            <span>Memuat daftar event Latber...</span>
          </div>
        ) : events.length === 0 ? (
          <div className="p-14 text-center space-y-3">
            <Activity className="w-8 h-8 text-slate-600 mx-auto" />
            <p className="text-sm font-bold text-white">Belum ada seri Latber</p>
            <p className="text-xs text-slate-400">Klik tombol &ldquo;Tambah Latber&rdquo; untuk membuat event pertama.</p>
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-sans text-base font-bold text-white">{ev.title}</h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        ev.is_active && ev.is_registration_open
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-slate-500/15 text-slate-400 border-slate-500/30'
                      }`}
                    >
                      {ev.is_active ? (ev.is_registration_open ? 'Aktif & Buka' : 'Aktif (Ditutup)') : 'Nonaktif'}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] font-mono text-slate-300">
                      {ev.payment_mode}
                    </span>
                    {ev.stats.waiting_verification_orders > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold">
                        {ev.stats.waiting_verification_orders} Bukti Menunggu Cek
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
                    <span className="font-mono text-[#e9c176]">/latber/{ev.slug}</span>
                    <span>{ev.location || 'Lokasi belum diatur'}</span>
                    <span>
                      {ev.event_date
                        ? new Date(ev.event_date).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : 'Tanggal belum diatur'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 flex flex-wrap gap-x-4 gap-y-1 pt-0.5 font-mono">
                    <span>Pendaftar: {ev.stats.total_registrations}</span>
                    <span className="text-emerald-300">Lunas: {ev.stats.paid_registrations}</span>
                    <span className="text-cyan-300">Jersey: {ev.stats.jersey_po_paid}</span>
                    <span className="text-[#e9c176]">Omzet: {formatRupiah(ev.stats.paid_revenue)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <Link
                    href={`/admin/latber/${ev.id}`}
                    className="px-3.5 py-2 rounded-xl bg-[#e9c176] hover:bg-[#f0cf8b] text-[#0d1c32] text-xs font-extrabold inline-flex items-center gap-1.5 transition-all"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Kelola &amp; Harga</span>
                  </Link>
                  <Link
                    href={`/latber/${ev.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 text-xs font-semibold inline-flex items-center gap-1.5"
                    title="Buka form publik"
                  >
                    <span>Form</span>
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDuplicate(ev)}
                    className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 cursor-pointer"
                    title="Duplikat Event Latber"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(ev)}
                    className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 cursor-pointer"
                    title="Hapus Event (hanya jika 0 pendaftar)"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Tambah Latber Baru */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-[#0d1c32] border border-white/15 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
              <h2 className="font-sans text-base font-bold text-white">Tambah Seri Latber Baru</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-4 text-xs max-h-[80vh] overflow-y-auto">
              <div className="space-y-1">
                <label className="font-bold text-slate-300">Judul Event *</label>
                <input
                  required
                  value={formTitle}
                  onChange={(e) => {
                    setFormTitle(e.target.value);
                    if (!slugTouched) setFormSlug(slugifyLatberTitle(e.target.value));
                  }}
                  placeholder="Contoh: Latber Pawitra #2"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white focus:border-[#e9c176] outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-300">Slug URL *</label>
                <div className="flex items-center rounded-xl bg-black/40 border border-white/15 px-3">
                  <span className="text-slate-500 font-mono">/latber/</span>
                  <input
                    required
                    value={formSlug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setFormSlug(slugifyLatberTitle(e.target.value));
                    }}
                    placeholder="latber-pawitra-2"
                    className="w-full py-2.5 bg-transparent text-[#e9c176] font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Tanggal Latber</label>
                  <input
                    type="datetime-local"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Lokasi</label>
                  <input
                    value={formLocation}
                    onChange={(e) => setFormLocation(e.target.value)}
                    placeholder="Mojokerto, Jawa Timur"
                    className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Mode Pembayaran</label>
                  <select
                    value={formPaymentMode}
                    onChange={(e) => setFormPaymentMode(e.target.value as LatberPaymentMode)}
                    className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
                  >
                    <option value="manual_transfer">Transfer Manual (+ Upload Bukti)</option>
                    <option value="free">Gratis (Rp 0)</option>
                    <option value="ipaymu">iPaymu QRIS (Tahap 2)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">Biaya Admin Individu (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={formAdminFee}
                    onChange={(e) => setFormAdminFee(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none"
                  />
                  <span className="text-[10px] text-slate-400">Mode Bulk selalu Rp 0 per rombongan.</span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-300">Info Rekening Transfer Manual</label>
                <textarea
                  rows={3}
                  value={formManualInfo}
                  onChange={(e) => setFormManualInfo(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">No. WhatsApp Panitia</label>
                  <input
                    value={formWa}
                    onChange={(e) => setFormWa(e.target.value)}
                    placeholder="6285186151653"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-300">No. WA Owner Event (Sponsorship)</label>
                  <input
                    value={formOwnerEvent}
                    onChange={(e) => setFormOwnerEvent(e.target.value)}
                    placeholder="Opsional (kosong = pakai WA panitia)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-300">Link Grup WhatsApp Peserta (opsional)</label>
                <input
                  type="url"
                  value={formWaGroupUrl}
                  onChange={(e) => setFormWaGroupUrl(e.target.value)}
                  placeholder="https://chat.whatsapp.com/..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none"
                />
                <span className="text-[10px] text-slate-400">
                  Otomatis disertakan pada pesan WA konfirmasi lunas (paid).
                </span>
              </div>

              <div className="space-y-3 pt-2 border-t border-white/10">
                <MediaFieldInput
                  label="URL Banner / Logo Event (opsional)"
                  value={formBannerUrl}
                  onChange={setFormBannerUrl}
                  placeholder="https://... atau pilih dari Media Library"
                />

                <MediaFieldInput
                  label="URL Background Halaman Detail (opsional)"
                  value={formDetailBgUrl}
                  onChange={setFormDetailBgUrl}
                  placeholder="https://... (terpisah dari banner)"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <MediaFieldInput
                    label="Sponsor Kiri Atas (PNG)"
                    value={formSponsorLeftUrl}
                    onChange={setFormSponsorLeftUrl}
                    placeholder="Opsional"
                    modalTitle="Pilih Sponsor Kiri Atas"
                  />
                  <MediaFieldInput
                    label="Sponsor Kanan Atas (PNG)"
                    value={formSponsorRightUrl}
                    onChange={setFormSponsorRightUrl}
                    placeholder="Opsional"
                    modalTitle="Pilih Sponsor Kanan Atas"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <MediaFieldInput
                    label="Size Chart Laki-laki"
                    value={formSizeChartMaleUrl}
                    onChange={setFormSizeChartMaleUrl}
                    placeholder="Opsional"
                    modalTitle="Pilih Size Chart Laki-laki"
                  />
                  <MediaFieldInput
                    label="Size Chart Perempuan"
                    value={formSizeChartFemaleUrl}
                    onChange={setFormSizeChartFemaleUrl}
                    placeholder="Opsional"
                    modalTitle="Pilih Size Chart Perempuan"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-300">Warna Background Banner</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={toColorInputValue(formBannerBgColor)}
                        onChange={(e) => setFormBannerBgColor(e.target.value)}
                        className="w-10 h-9 rounded-lg bg-transparent border border-white/20 cursor-pointer shrink-0 p-0.5"
                        title="Pilih warna background banner"
                      />
                      <input
                        value={formBannerBgColor}
                        onChange={(e) => setFormBannerBgColor(e.target.value)}
                        placeholder="#000000"
                        className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {LATBER_BANNER_BG_PRESETS.map((preset) => {
                        const active = normalizeBannerBgColor(formBannerBgColor) === preset.hex;
                        return (
                          <button
                            key={preset.hex}
                            type="button"
                            onClick={() => setFormBannerBgColor(preset.hex)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer transition-all ${
                              active
                                ? 'border-[#e9c176] bg-[#e9c176]/15 text-[#e9c176]'
                                : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-white/30 shrink-0"
                              style={{ backgroundColor: preset.hex }}
                            />
                            <span>{preset.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-300">Mode Tampilan Banner</label>
                    <select
                      value={formBannerFit}
                      onChange={(e) => setFormBannerFit(e.target.value as LatberBannerFit)}
                      className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
                    >
                      <option value="contain">Logo / Utuh (contain)</option>
                      <option value="cover">Foto Penuh (cover)</option>
                    </select>
                    <p className="text-[10px] text-slate-400">
                      Pilih <strong>Logo / Utuh</strong> agar logo tidak terpotong; <strong>Foto Penuh</strong> untuk foto landscape.
                    </p>
                  </div>
                </div>
                <div className="space-y-1.5 pt-1">
                  <label className="font-bold text-slate-300">Warna Aksen Tombol &amp; Pilihan Aktif</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={expandHexColor(formAccentColor, DEFAULT_LATBER_ACCENT_COLOR)}
                      onChange={(e) => setFormAccentColor(e.target.value)}
                      className="w-10 h-9 rounded-lg bg-transparent border border-white/20 cursor-pointer shrink-0 p-0.5"
                      title="Pilih warna aksen tombol"
                    />
                    <input
                      value={formAccentColor}
                      onChange={(e) => setFormAccentColor(e.target.value)}
                      placeholder="#39ff14"
                      className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {LATBER_ACCENT_COLOR_PRESETS.map((preset) => {
                      const active = normalizeAccentColor(formAccentColor) === preset.hex;
                      return (
                        <button
                          key={preset.hex}
                          type="button"
                          onClick={() => setFormAccentColor(preset.hex)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer transition-all ${
                            active
                              ? 'border-[#e9c176] bg-[#e9c176]/15 text-[#e9c176]'
                              : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-white/30 shrink-0"
                            style={{ backgroundColor: preset.hex }}
                          />
                          <span>{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formAutoGenerateBib}
                  onChange={(e) => setFormAutoGenerateBib(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-emerald-500 shrink-0"
                />
                <div className="space-y-0.5">
                  <span className="font-bold text-white block">
                    Auto-Generate No. BIB saat Lunas (M-00001 / F-00001)
                  </span>
                  <span className="text-[10px] text-emerald-200/80 block">
                    Otomatis berurutan per gender &amp; unik per event untuk paket Latber / Latber + Jersey (Jersey Only dilewati).
                  </span>
                </div>
              </label>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/5 text-slate-300 border border-white/10 font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl bg-[#e9c176] hover:bg-[#f0cf8b] text-[#0d1c32] font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {creating ? 'Menyimpan...' : 'Simpan Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
