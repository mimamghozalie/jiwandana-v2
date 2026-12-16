'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  ArrowLeft,
  Save,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Settings,
  DollarSign,
  Users,
  Shirt,
  Eye,
  Calculator,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Copy,
} from 'lucide-react';
import {
  DEFAULT_LATBER_ACCENT_COLOR,
  DEFAULT_LATBER_BANNER_BG,
  DEFAULT_LATBER_EXTRA_XL_FEE,
  LATBER_ACCENT_COLOR_PRESETS,
  LATBER_BANNER_BG_PRESETS,
  LATBER_MAX_XL_SIZE,
  LATBER_STANDARD_SIZES,
  type LatberBannerFit,
  type LatberEventRecord,
  type LatberPricingRule,
  type LatberRegistrationType,
  type LatberJerseySize,
  type LatberJerseyType,
  type LatberJerseyVariant,
  calculateLatberItemPrice,
  calculateLatberOrderTotals,
  expandHexColor,
  formatRupiah,
  getAccentContrastColors,
  getLatberRuleLabel,
  normalizeAccentColor,
  normalizeBannerBgColor,
  normalizeBannerFit,
  normalizeJerseyVariants,
  normalizeWhatsapp,
} from '@/lib/latberPricing';
import MediaFieldInput from '@/components/admin/media/MediaFieldInput';
import { buildLatberPaidWaMessage, buildLatberWaUrl } from '@/lib/latberWhatsApp';

interface AdminLatberDetailClientProps {
  eventId: string;
}

type TabKey = 'info' | 'pricing' | 'registrations';

export default function AdminLatberDetailClient({ eventId }: AdminLatberDetailClientProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('info');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [event, setEvent] = useState<LatberEventRecord | null>(null);
  const [rules, setRules] = useState<LatberPricingRule[]>([]);

  // Data pendaftar
  const [payments, setPayments] = useState<any[]>([]);
  const [registrations, setRegistrations] = useState<any[]>([]);
  const [jerseySummary, setJerseySummary] = useState<{
    total_paid: number;
    sizes?: string[];
    matrix: Record<string, Record<string, number>>;
    rows?: Array<{
      key: string;
      jersey_type: string;
      jersey_variant: string | null;
      counts: Record<string, number>;
    }>;
  }>({
    total_paid: 0,
    sizes: [...LATBER_STANDARD_SIZES],
    matrix: {},
    rows: [],
  });
  const [loadingRegs, setLoadingRegs] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedPaymentIds, setExpandedPaymentIds] = useState<Set<string>>(new Set());
  const [generateBibOnPaid, setGenerateBibOnPaid] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    nama_lengkap: string;
    order_id: string;
    no_bib?: string | null;
    member_count: number;
  } | null>(null);
  const [deletingReg, setDeletingReg] = useState(false);

  // Kalkulator simulasi harga di tab pricing
  const [simMode, setSimMode] = useState<'individu' | 'bulk'>('individu');
  const [simRegType, setSimRegType] = useState<LatberRegistrationType>('latber_jersey');
  const [simJerseyType, setSimJerseyType] = useState<LatberJerseyType>('short_sleeve');
  const [simJerseyVariant, setSimJerseyVariant] = useState<string>('');
  const [simJerseySize, setSimJerseySize] = useState<LatberJerseySize>('L');
  const [simCustomSize, setSimCustomSize] = useState<string>('XXL');

  const showToast = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 4000);
  };

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/latber/${eventId}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);
      setEvent(json.data.event);
      setGenerateBibOnPaid(json.data.event?.auto_generate_bib !== false);
      const loadedRules: LatberPricingRule[] = json.data.rules || [];
      const hasCustomRule = loadedRules.some((r) => r.rule_type === 'jersey_size' && r.item_key === 'CUSTOM');
      setRules(
        hasCustomRule
          ? loadedRules
          : [
              ...loadedRules,
              {
                rule_type: 'jersey_size',
                item_key: 'CUSTOM',
                label: `Custom (XXL-${LATBER_MAX_XL_SIZE}XL)`,
                amount: DEFAULT_LATBER_EXTRA_XL_FEE,
                is_enabled: true,
                sort_order: 6,
              },
            ]
      );
    } catch (err: any) {
      showToast('error', err.message || 'Gagal memuat detail event.');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  const fetchRegistrations = useCallback(async () => {
    setLoadingRegs(true);
    try {
      const res = await fetch(`/api/admin/latber/${eventId}/registrations`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);
      setPayments(json.data.payments || []);
      setRegistrations(json.data.registrations || []);
      setJerseySummary(json.data.jersey_summary || { total_paid: 0, matrix: {} });
    } catch (err: any) {
      showToast('error', err.message || 'Gagal memuat data pendaftar.');
    } finally {
      setLoadingRegs(false);
    }
  }, [eventId]);

  useEffect(() => {
    fetchDetail();
    fetchRegistrations();
  }, [fetchDetail, fetchRegistrations]);

  const handleSaveEvent = async () => {
    if (!event) return;
    setSaving(true);
    try {
      const payloadEvent = {
        ...event,
        banner_bg_color: normalizeBannerBgColor(event.banner_bg_color),
        banner_fit: normalizeBannerFit(event.banner_fit),
        accent_color: normalizeAccentColor(event.accent_color),
      };
      const res = await fetch(`/api/admin/latber/${eventId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: payloadEvent }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);
      setEvent(json.data.event);
      setGenerateBibOnPaid(json.data.event?.auto_generate_bib !== false);
      showToast('success', 'Informasi event berhasil disimpan.');
    } catch (err: any) {
      showToast('error', err.message || 'Gagal menyimpan info event.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRules = async () => {
    if (!event) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/latber/${eventId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: { admin_fee: event.admin_fee }, rules }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);
      setEvent(json.data.event);
      setGenerateBibOnPaid(json.data.event?.auto_generate_bib !== false);
      const loadedRules: LatberPricingRule[] = json.data.rules || [];
      const hasCustomRule = loadedRules.some((r) => r.rule_type === 'jersey_size' && r.item_key === 'CUSTOM');
      setRules(
        hasCustomRule
          ? loadedRules
          : [
              ...loadedRules,
              {
                rule_type: 'jersey_size',
                item_key: 'CUSTOM',
                label: `Custom (XXL-${LATBER_MAX_XL_SIZE}XL)`,
                amount: DEFAULT_LATBER_EXTRA_XL_FEE,
                is_enabled: true,
                sort_order: 6,
              },
            ]
      );
      showToast('success', 'Aturan biaya dinamis berhasil diperbarui.');
    } catch (err: any) {
      showToast('error', err.message || 'Gagal menyimpan aturan biaya.');
    } finally {
      setSaving(false);
    }
  };

  const updateRule = (ruleType: string, itemKey: string, patch: Partial<LatberPricingRule>) => {
    setRules((prev) =>
      prev.map((r) =>
        r.rule_type === ruleType && r.item_key === itemKey ? { ...r, ...patch } : r
      )
    );
  };

  const handleUpdatePaymentStatus = async (paymentId: string, status: 'paid' | 'rejected') => {
    let rejectionReason = '';
    if (status === 'rejected') {
      const input = window.prompt('Masukkan alasan penolakan bukti transfer (akan dilihat peserta):', 'Bukti transfer kurang jelas / nominal belum sesuai.');
      if (input === null) return;
      rejectionReason = input;
    }

    try {
      const res = await fetch(`/api/admin/latber/${eventId}/registrations`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payment_id: paymentId,
          status,
          rejection_reason: rejectionReason,
          generate_bib: status === 'paid' ? generateBibOnPaid : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);
      showToast(json.data?.bib_warning ? 'error' : 'success', json.message);
      fetchRegistrations();
    } catch (err: any) {
      showToast('error', err.message || 'Gagal memperbarui status.');
    }
  };

  const handleConfirmDeleteParticipant = async () => {
    if (!deleteTarget) return;
    setDeletingReg(true);
    try {
      const res = await fetch(
        `/api/admin/latber/${eventId}/registrations?registration_id=${encodeURIComponent(deleteTarget.id)}`,
        { method: 'DELETE' }
      );
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || 'Gagal menghapus peserta.');
      showToast('success', json.message);
      setDeleteTarget(null);
      fetchRegistrations();
    } catch (err: any) {
      showToast('error', err.message || 'Gagal menghapus peserta.');
    } finally {
      setDeletingReg(false);
    }
  };

  useEffect(() => {
    if (!deleteTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deletingReg) setDeleteTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget, deletingReg]);

  const simCalc = useMemo(() => {
    const item = calculateLatberItemPrice(rules, {
      registrasi_type: simRegType,
      jersey_type: simRegType === 'latber' ? null : simJerseyType,
      jersey_variant: simRegType === 'latber' ? null : simJerseyVariant || null,
      ukuran_jersey: simRegType === 'latber' ? null : simJerseySize,
      custom_jersey_size: simRegType === 'latber' || simJerseySize !== 'CUSTOM' ? null : simCustomSize,
    });
    const order = calculateLatberOrderTotals({
      mode: simMode,
      eventPaymentMode: event?.payment_mode || 'manual_transfer',
      eventAdminFee: event?.admin_fee || 0,
      itemsTotal: item.total_amount,
    });
    return { item, order };
  }, [rules, simRegType, simJerseyType, simJerseyVariant, simJerseySize, simCustomSize, simMode, event]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payments.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (modeFilter !== 'all' && p.registration_mode !== modeFilter) return false;
      if (!q) return true;
      const members = registrations.filter((r) => r.payment_id === p.id);
      return (
        String(p.order_id || '').toLowerCase().includes(q) ||
        String(p.community_name || '').toLowerCase().includes(q) ||
        String(p.pic_name || '').toLowerCase().includes(q) ||
        members.some(
          (m) =>
            String(m.nama_lengkap || '').toLowerCase().includes(q) ||
            String(m.no_whatsapp || '').toLowerCase().includes(q) ||
            String(m.no_bib || '').toLowerCase().includes(q)
        )
      );
    });
  }, [payments, registrations, statusFilter, modeFilter, searchQuery]);

  const toggleExpand = (id: string) => {
    setExpandedPaymentIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toLocalDateTimeInput = (iso: string | null) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const offset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - offset).toISOString().slice(0, 16);
  };

  const formatDateTimeWib = (iso: string | null | undefined) => {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '-';
    return `${d.toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })} WIB`;
  };

  const toColorInputValue = (raw: string | null | undefined) => {
    const normalized = normalizeBannerBgColor(raw);
    if (normalized.length === 4) {
      return `#${normalized[1]}${normalized[1]}${normalized[2]}${normalized[2]}${normalized[3]}${normalized[3]}`;
    }
    return normalized;
  };

  if (loading) {
    return (
      <div className="p-16 flex items-center justify-center gap-2 text-slate-400 text-sm">
        <RefreshCw className="w-5 h-5 text-[#e9c176] animate-spin" />
        <span>Memuat pengaturan Latber...</span>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="p-12 text-center space-y-3">
        <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
        <p className="text-sm text-white font-bold">Event Latber tidak ditemukan.</p>
        <Link href="/admin/latber" className="text-xs text-[#e9c176] underline">
          Kembali ke Daftar Latber
        </Link>
      </div>
    );
  }

  const regRules = rules.filter((r) => r.rule_type === 'registration');
  const typeRules = rules.filter((r) => r.rule_type === 'jersey_type');
  const sizeRules = rules.filter((r) => r.rule_type === 'jersey_size' && r.item_key !== 'XXL');

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      paid: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      free: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      waiting_verification: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      pending: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
      rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
      cancelled: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    };
    return map[status] || 'bg-slate-500/15 text-slate-300 border-slate-500/30';
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="space-y-1">
          <Link
            href="/admin/latber"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-[#e9c176]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Daftar Latber</span>
          </Link>
          <h1 className="font-sans text-2xl sm:text-3xl font-bold text-white tracking-tight">{event.title}</h1>
          <p className="text-xs font-mono text-[#e9c176]">/latber/{event.slug}</p>
        </div>

        <Link
          href={`/latber/${event.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 text-xs font-semibold inline-flex items-center gap-2 self-start sm:self-auto"
        >
          <span>Buka Form Publik</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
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

      {/* Tab Switcher */}
      <div className="flex items-center gap-2 p-1 rounded-2xl bg-black/40 border border-white/10 flex-wrap">
        <button
          type="button"
          onClick={() => setActiveTab('info')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'info' ? 'bg-[#e9c176] text-[#0d1c32]' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Info &amp; Pembayaran</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('pricing')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'pricing' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>Biaya Dinamis</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('registrations');
            fetchRegistrations();
          }}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'registrations' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Pendaftar &amp; Bukti ({registrations.length})</span>
        </button>
      </div>

      {/* TAB 1: INFO & PEMBAYARAN */}
      {activeTab === 'info' && (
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
              onClick={handleSaveEvent}
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#e9c176] hover:bg-[#f0cf8b] text-[#0d1c32] font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Info Event'}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: BIAYA DINAMIS */}
      {activeTab === 'pricing' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
          <div className="lg:col-span-2 space-y-5">
            {/* A. Biaya Admin Individu */}
            <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3">
              <h3 className="font-sans text-sm font-bold text-white">Biaya Admin Transaksi</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Biaya Admin Individu (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={event.admin_fee}
                    onChange={(e) => setEvent({ ...event, admin_fee: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none focus:border-cyan-400"
                  />
                </div>
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[11px]">
                  Mode <strong>Komunitas / Bulk (min. 5 org)</strong> otomatis <strong>Rp 0</strong> biaya admin per rombongan.
                </div>
              </div>
            </div>

            {/* B. Harga Dasar Registrasi */}
            <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3">
              <h3 className="font-sans text-sm font-bold text-white">1. Harga Dasar per Jenis Registrasi</h3>
              <div className="space-y-2">
                {regRules.map((r) => (
                  <div
                    key={r.item_key}
                    className="grid grid-cols-12 gap-2.5 items-center p-3 rounded-xl bg-black/30 border border-white/5"
                  >
                    <div className="col-span-5 sm:col-span-5">
                      <input
                        value={r.label}
                        onChange={(e) => updateRule(r.rule_type, r.item_key, { label: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-white font-semibold"
                      />
                    </div>
                    <div className="col-span-5 sm:col-span-5">
                      <input
                        type="number"
                        value={r.amount}
                        onChange={(e) => updateRule(r.rule_type, r.item_key, { amount: Number(e.target.value) || 0 })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-[#e9c176] font-mono"
                      />
                    </div>
                    <label className="col-span-2 flex justify-end items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={r.is_enabled}
                        onChange={(e) => updateRule(r.rule_type, r.item_key, { is_enabled: e.target.checked })}
                        className="w-4 h-4 accent-cyan-500"
                      />
                      <span className="hidden sm:inline text-[10px] text-slate-400">Aktif</span>
                    </label>
                  </div>
                ))}
              </div>
            </div>

            {/* C. Penyesuaian Jersey Type & Varian Gambar */}
            <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3">
              <div>
                <h3 className="font-sans text-sm font-bold text-white">2. Penyesuaian Biaya &amp; Varian Gambar Tipe Jersey</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Tambahkan 2 atau lebih varian gambar (mis. <strong className="text-slate-200">GREEN</strong>, <strong className="text-slate-200">BLUE</strong>). Jika suatu jenis punya varian, peserta <strong>wajib</strong> memilih salah satu lewat tombol <em>Pilih Warna Jersey</em>. Harga tetap mengikuti baris Tipe Jersey.
                </p>
              </div>
              <div className="space-y-3">
                {typeRules.map((r) => {
                  const rawVariants: LatberJerseyVariant[] = Array.isArray(r.variants) ? r.variants : [];
                  const setVariants = (next: LatberJerseyVariant[]) =>
                    updateRule(r.rule_type, r.item_key, { variants: next });

                  return (
                    <div
                      key={r.item_key}
                      className="p-3 rounded-2xl bg-black/30 border border-white/10 space-y-3"
                    >
                      <div className="grid grid-cols-12 gap-2.5 items-center">
                        <div className="col-span-5">
                          <input
                            value={r.label}
                            onChange={(e) => updateRule(r.rule_type, r.item_key, { label: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-white font-semibold"
                          />
                        </div>
                        <div className="col-span-5">
                          <input
                            type="number"
                            value={r.amount}
                            onChange={(e) => updateRule(r.rule_type, r.item_key, { amount: Number(e.target.value) || 0 })}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-cyan-300 font-mono"
                          />
                        </div>
                        <label className="col-span-2 flex justify-end items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={r.is_enabled}
                            onChange={(e) => updateRule(r.rule_type, r.item_key, { is_enabled: e.target.checked })}
                            className="w-4 h-4 accent-cyan-500"
                          />
                          <span className="hidden sm:inline text-[10px] text-slate-400">Aktif</span>
                        </label>
                      </div>

                      {/* Varian Gambar Jersey */}
                      <div className="pl-2 sm:pl-3 border-l-2 border-cyan-500/30 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-300">
                            Varian / Warna ({rawVariants.length})
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setVariants([
                                ...rawVariants,
                                { key: `var-${Date.now()}-${rawVariants.length}`, label: '', image_url: '' },
                              ])
                            }
                            className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Tambah Varian</span>
                          </button>
                        </div>

                        {rawVariants.length > 0 && (
                          <div className="space-y-2">
                            {rawVariants.map((v, vIdx) => (
                              <div
                                key={`${r.item_key}-${v.key}-${vIdx}`}
                                className="p-2.5 rounded-xl bg-black/35 border border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                              >
                                <div className="sm:col-span-4">
                                  <input
                                    value={v.label}
                                    onChange={(e) => {
                                      const next = rawVariants.map((item, idx) =>
                                        idx === vIdx ? { ...item, label: e.target.value } : item
                                      );
                                      setVariants(next);
                                    }}
                                    placeholder="Nama varian (mis. GREEN)"
                                    className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white text-xs font-mono outline-none focus:border-cyan-400"
                                  />
                                </div>
                                <div className="sm:col-span-7">
                                  <MediaFieldInput
                                    value={v.image_url}
                                    onChange={(url) => {
                                      const next = rawVariants.map((item, idx) =>
                                        idx === vIdx ? { ...item, image_url: url } : item
                                      );
                                      setVariants(next);
                                    }}
                                    placeholder="Pilih / upload foto varian"
                                    modalTitle={`Pilih Foto ${r.label} — ${v.label || `Varian ${vIdx + 1}`}`}
                                  />
                                </div>
                                <div className="sm:col-span-1 flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => setVariants(rawVariants.filter((_, idx) => idx !== vIdx))}
                                    title="Hapus varian"
                                    className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-300 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* D. Penyesuaian Ukuran Jersey */}
            <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3">
              <div>
                <h3 className="font-sans text-sm font-bold text-white">3. Penyesuaian Biaya Ukuran Jersey (+/-)</h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Khusus baris <strong className="font-mono text-slate-200">CUSTOM</strong>: nominal adalah tarif{' '}
                  <strong>per penambahan XL di atas XL</strong> (mis. 5000 → XXL=+5k, 3XL=+10k, 4XL=+15k, s/d {LATBER_MAX_XL_SIZE}XL).
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {sizeRules.map((r) => (
                  <div
                    key={r.item_key}
                    className={`flex items-center gap-2 p-2.5 rounded-xl bg-black/30 border border-white/5 ${
                      r.item_key === 'CUSTOM' ? 'sm:col-span-2 border-amber-500/25' : ''
                    }`}
                  >
                    <span className={`${r.item_key === 'CUSTOM' ? 'w-28 text-[11px]' : 'w-10'} font-mono font-bold text-white shrink-0`}>
                      {r.item_key === 'CUSTOM' ? 'CUSTOM (/XL)' : r.item_key}
                    </span>
                    <input
                      type="number"
                      value={r.amount}
                      onChange={(e) => updateRule(r.rule_type, r.item_key, { amount: Number(e.target.value) || 0 })}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-cyan-300 font-mono"
                    />
                    <input
                      type="checkbox"
                      checked={r.is_enabled}
                      onChange={(e) => updateRule(r.rule_type, r.item_key, { is_enabled: e.target.checked })}
                      className="w-4 h-4 accent-cyan-500"
                      title="Aktif / Nonaktif"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSaveRules}
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Menyimpan...' : 'Simpan Aturan Biaya'}</span>
              </button>
            </div>
          </div>

          {/* Simulasi Kalkulator Harga Live */}
          <div className="lg:col-span-1">
            <div className="sticky top-24 rounded-3xl bg-gradient-to-br from-[#102238] to-[#0a1424] border border-cyan-500/30 p-5 space-y-4 shadow-xl">
              <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm">
                <Calculator className="w-4 h-4" />
                <span>Simulasi Biaya Live</span>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/40 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setSimMode('individu')}
                    className={`py-1.5 rounded-lg font-bold cursor-pointer ${
                      simMode === 'individu' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'
                    }`}
                  >
                    Individu
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimMode('bulk')}
                    className={`py-1.5 rounded-lg font-bold cursor-pointer ${
                      simMode === 'bulk' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'
                    }`}
                  >
                    Bulk (Fee 0)
                  </button>
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400 font-semibold">Registrasi</label>
                  <select
                    value={simRegType}
                    onChange={(e) => setSimRegType(e.target.value as LatberRegistrationType)}
                    className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
                  >
                    <option value="latber">Latber</option>
                    <option value="jersey_only">Jersey Only</option>
                    <option value="latber_jersey">Latber + Jersey</option>
                  </select>
                </div>

                {simRegType !== 'latber' && (
                  <>
                    <div className="space-y-1">
                      <label className="text-slate-400 font-semibold">Tipe Jersey</label>
                      <select
                        value={simJerseyType}
                        onChange={(e) => {
                          setSimJerseyType(e.target.value as LatberJerseyType);
                          setSimJerseyVariant('');
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
                      >
                        {typeRules.map((r) => (
                          <option key={r.item_key} value={r.item_key}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {(() => {
                      const simRule = typeRules.find((r) => r.item_key === simJerseyType);
                      const simVars = simRule ? normalizeJerseyVariants(simRule.variants) : [];
                      if (simVars.length === 0) return null;
                      return (
                        <div className="space-y-1">
                          <label className="text-slate-400 font-semibold">Varian Jersey</label>
                          <select
                            value={simJerseyVariant}
                            onChange={(e) => setSimJerseyVariant(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
                          >
                            <option value="">-- Pilih Varian --</option>
                            {simVars.map((v) => (
                              <option key={v.key} value={v.label}>
                                {v.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })()}
                    <div className="space-y-1">
                      <label className="text-slate-400 font-semibold">Ukuran Jersey</label>
                      <select
                        value={simJerseySize}
                        onChange={(e) => setSimJerseySize(e.target.value as LatberJerseySize)}
                        className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
                      >
                        {sizeRules.map((r) => (
                          <option key={r.item_key} value={r.item_key}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {simJerseySize === 'CUSTOM' && (
                      <div className="space-y-1">
                        <label className="text-slate-400 font-semibold">Ukuran Custom (XXL–{LATBER_MAX_XL_SIZE}XL)</label>
                        <input
                          value={simCustomSize}
                          onChange={(e) => setSimCustomSize(e.target.value)}
                          placeholder="XXL / 3XL"
                          className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none"
                        />
                        {simCalc.item.errors.length > 0 && (
                          <p className="text-[10px] text-rose-300">{simCalc.item.errors.join(' ')}</p>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="pt-3 border-t border-white/10 space-y-2 font-mono">
                <div className="flex justify-between text-slate-300">
                  <span>Harga Dasar</span>
                  <span>{formatRupiah(simCalc.item.base_amount)}</span>
                </div>
                {simCalc.item.includes_jersey && (
                  <>
                    <div className="flex justify-between text-slate-300">
                      <span>Tipe Jersey</span>
                      <span>{formatRupiah(simCalc.item.jersey_type_fee)}</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>Ukuran Jersey</span>
                      <span>{formatRupiah(simCalc.item.jersey_size_fee)}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between text-slate-300">
                  <span>Biaya Admin</span>
                  <span>{formatRupiah(simCalc.order.adminFee)}</span>
                </div>
                <div className="pt-2 border-t border-white/10 flex justify-between text-sm font-bold text-[#e9c176]">
                  <span>Total</span>
                  <span>{formatRupiah(simCalc.order.totalPayment)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PENDAFTAR, BUKTI TRANSFER & REKAP JERSEY */}
      {activeTab === 'registrations' && (
        <div className="space-y-5 text-xs">
          {/* Rekap Matriks Produksi Jersey */}
          <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-sans text-sm font-bold text-white flex items-center gap-2">
                <Shirt className="w-4 h-4 text-cyan-400" />
                <span>Rekap Produksi Jersey (Lunas / Gratis)</span>
              </h3>
              <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-mono font-bold">
                Total: {jerseySummary.total_paid} pcs
              </span>
            </div>
            <div className="overflow-x-auto">
              {(() => {
                const sizeCols =
                  jerseySummary.sizes && jerseySummary.sizes.length > 0
                    ? jerseySummary.sizes
                    : [...LATBER_STANDARD_SIZES];
                return (
                  <table className="w-full text-center border-collapse">
                    <thead>
                      <tr className="bg-black/30 text-slate-400 text-[11px] uppercase">
                        <th className="py-2 px-3 text-left">Tipe Jersey</th>
                        {sizeCols.map((s) => (
                          <th key={s} className="py-2 px-3 font-mono">{s}</th>
                        ))}
                        <th className="py-2 px-3 text-cyan-300">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 font-mono">
                      {jerseySummary.rows && jerseySummary.rows.length > 0
                        ? jerseySummary.rows.map((row) => {
                            const sub = sizeCols.reduce((sum, s) => sum + (row.counts[s] || 0), 0);
                            return (
                              <tr key={row.key}>
                                <td className="py-2 px-3 text-left font-sans font-semibold text-white whitespace-nowrap">
                                  {getLatberRuleLabel(rules, 'jersey_type', row.jersey_type)}
                                  {row.jersey_variant && (
                                    <span className="ml-1.5 px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-mono text-[10px]">
                                      {row.jersey_variant}
                                    </span>
                                  )}
                                </td>
                                {sizeCols.map((s) => (
                                  <td key={s} className="py-2 px-3 text-slate-300">
                                    {row.counts[s] || 0}
                                  </td>
                                ))}
                                <td className="py-2 px-3 font-bold text-cyan-300">{sub}</td>
                              </tr>
                            );
                          })
                        : ['short_sleeve', 'long_sleeve', 'singlet'].map((tKey) => {
                            const rowObj = jerseySummary.matrix[tKey] || {};
                            const sub = sizeCols.reduce((sum, s) => sum + (rowObj[s] || 0), 0);
                            return (
                              <tr key={tKey}>
                                <td className="py-2 px-3 text-left font-sans font-semibold text-white">
                                  {getLatberRuleLabel(rules, 'jersey_type', tKey)}
                                </td>
                                {sizeCols.map((s) => (
                                  <td key={s} className="py-2 px-3 text-slate-300">
                                    {rowObj[s] || 0}
                                  </td>
                                ))}
                                <td className="py-2 px-3 font-bold text-cyan-300">{sub}</td>
                              </tr>
                            );
                          })}
                    </tbody>
                  </table>
                );
              })()}
            </div>
          </div>

          {/* Filter Order */}
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari Order ID, No. BIB, Nama, Komunitas, atau WA..."
              className="flex-1 min-w-[220px] px-3.5 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none focus:border-emerald-400"
            />
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
            >
              <option value="all">Semua Mode</option>
              <option value="individu">Individu</option>
              <option value="bulk">Komunitas / Bulk</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
            >
              <option value="all">Semua Status</option>
              <option value="waiting_verification">Menunggu Verifikasi</option>
              <option value="pending">Pending (Belum Upload)</option>
              <option value="paid">Lunas (Paid)</option>
              <option value="free">Gratis (Free)</option>
              <option value="rejected">Ditolak</option>
            </select>
            <button
              type="button"
              onClick={fetchRegistrations}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 cursor-pointer"
              title="Refresh pendaftar"
            >
              <RefreshCw className={`w-4 h-4 ${loadingRegs ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={generateBibOnPaid}
              onChange={(e) => setGenerateBibOnPaid(e.target.checked)}
              className="w-3.5 h-3.5 accent-emerald-500"
            />
            <span>
              Auto-generate No. BIB (<strong className="font-mono text-white">M-00001 / F-00001</strong>) saat klik{' '}
              <strong>Tandai Lunas</strong> (khusus paket Latber &amp; Latber + Jersey)
            </span>
          </label>

          {/* Daftar Transaksi / Batch */}
          <div className="space-y-3">
            {filteredPayments.length === 0 ? (
              <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-12 text-center text-slate-400">
                Belum ada transaksi yang sesuai filter.
              </div>
            ) : (
              filteredPayments.map((p) => {
                const members = registrations.filter((r) => r.payment_id === p.id);
                const isExpanded = expandedPaymentIds.has(p.id);
                const primaryWa = normalizeWhatsapp(p.pic_whatsapp || members[0]?.no_whatsapp || '');
                const isPaid = p.status === 'paid';
                const paidWaMessage =
                  isPaid && event
                    ? buildLatberPaidWaMessage({
                        event,
                        payment: p,
                        participants: members,
                        rules,
                      })
                    : '';
                const waHref = buildLatberWaUrl(primaryWa, isPaid ? paidWaMessage : undefined);

                return (
                  <div
                    key={p.id}
                    className="rounded-2xl bg-[#0c1829] border border-white/10 overflow-hidden"
                  >
                    <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-[#e9c176]">{p.order_id}</span>
                          <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-bold uppercase text-slate-300">
                            {p.registration_mode === 'bulk'
                              ? `Bulk (${p.participant_count} org)`
                              : 'Individu'}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge(p.status)}`}>
                            {p.status}
                          </span>
                        </div>
                        <div className="text-white font-semibold">
                          {p.registration_mode === 'bulk'
                            ? `${p.community_name} — PIC: ${p.pic_name}`
                            : members[0]?.nama_lengkap || '-'}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono flex flex-wrap gap-x-4">
                          <span>Total: <strong className="text-white">{formatRupiah(p.total_payment)}</strong></span>
                          <span>Admin: {formatRupiah(p.admin_fee)}</span>
                          <span>Daftar: {formatDateTimeWib(p.created_at)}</span>
                          {p.rejection_reason && (
                            <span className="text-rose-300">Alasan tolak: {p.rejection_reason}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap shrink-0">
                        {p.payment_proof_url && (
                          <a
                            href={p.payment_proof_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 font-semibold inline-flex items-center gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Bukti Transfer</span>
                          </a>
                        )}
                        {isPaid && paidWaMessage && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(paidWaMessage);
                                showToast('success', `Pesan WA konfirmasi ${p.order_id} berhasil disalin.`);
                              } catch {
                                showToast('error', 'Gagal menyalin pesan WhatsApp.');
                              }
                            }}
                            title="Salin template pesan WA konfirmasi lunas"
                            className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Pesan</span>
                          </button>
                        )}
                        {primaryWa && (
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={isPaid ? 'Kirim konfirmasi lunas + No. BIB via WhatsApp' : 'Hubungi via WhatsApp'}
                            className={`px-3 py-1.5 rounded-xl font-semibold border transition-colors ${
                              isPaid
                                ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/35'
                                : 'bg-white/5 hover:bg-white/10 text-slate-200 border-white/10'
                            }`}
                          >
                            {isPaid ? 'WA Konfirmasi' : 'WA'}
                          </a>
                        )}
                        {p.status !== 'paid' && p.status !== 'free' && (
                          <button
                            type="button"
                            onClick={() => handleUpdatePaymentStatus(p.id, 'paid')}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Tandai Lunas</span>
                          </button>
                        )}
                        {(p.status === 'waiting_verification' || p.status === 'pending') && (
                          <button
                            type="button"
                            onClick={() => handleUpdatePaymentStatus(p.id, 'rejected')}
                            className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Tolak</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleExpand(p.id)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                          title="Lihat detail peserta"
                        >
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-white/10 bg-black/30 p-4 overflow-x-auto">
                        <table className="w-full text-left border-collapse text-[11px]">
                          <thead>
                            <tr className="text-slate-400 border-b border-white/10">
                              <th className="py-1.5 pr-3">No. BIB</th>
                              <th className="py-1.5 pr-3">Nama</th>
                              <th className="py-1.5 pr-3">Gender</th>
                              <th className="py-1.5 pr-3">Registrasi</th>
                              <th className="py-1.5 pr-3">Jersey</th>
                              <th className="py-1.5 pr-3">WhatsApp</th>
                              <th className="py-1.5 pr-3">iTRA / UTMB</th>
                              <th className="py-1.5 pr-3">Alamat</th>
                              <th className="py-1.5 pr-3 whitespace-nowrap">Waktu Daftar</th>
                              <th className="py-1.5 pr-3 text-right">Subtotal</th>
                              <th className="py-1.5 text-right">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5">
                            {members.map((m) => (
                              <tr key={m.id}>
                                <td className="py-2 pr-3 font-mono whitespace-nowrap">
                                  {m.no_bib ? (
                                    <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold">
                                      {m.no_bib}
                                    </span>
                                  ) : (
                                    <span className="text-slate-500">-</span>
                                  )}
                                </td>
                                <td className="py-2 pr-3 font-semibold text-white">
                                  <div>{m.nama_lengkap}</div>
                                  {m.nama_bib && (
                                    <div className="text-[10px] font-mono text-[#e9c176]">
                                      Nama BIB: {m.nama_bib}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2 pr-3 text-slate-300">{m.jenis_kelamin}</td>
                                <td className="py-2 pr-3 text-cyan-300">{m.registrasi_type}</td>
                                <td className="py-2 pr-3 text-slate-300">
                                  {m.registrasi_type === 'latber'
                                    ? '-'
                                    : `${getLatberRuleLabel(rules, 'jersey_type', m.jersey_type)}${
                                        m.jersey_variant ? ` / ${m.jersey_variant}` : ''
                                      } / ${m.ukuran_jersey}`}
                                </td>
                                <td className="py-2 pr-3 font-mono text-slate-300">{m.no_whatsapp}</td>
                                <td className="py-2 pr-3 text-[10px] font-mono text-slate-300 whitespace-nowrap">
                                  {m.username_itra || m.id_itra || m.username_utmb || m.id_utmb ? (
                                    <div className="space-y-0.5">
                                      {(m.username_itra || m.id_itra) && (
                                        <div>
                                          <span className="text-slate-400">iTRA:</span>{' '}
                                          {m.username_itra || '-'} ({m.id_itra || '-'})
                                        </div>
                                      )}
                                      {(m.username_utmb || m.id_utmb) && (
                                        <div>
                                          <span className="text-slate-400">UTMB:</span>{' '}
                                          {m.username_utmb || '-'} ({m.id_utmb || '-'})
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-slate-500">-</span>
                                  )}
                                </td>
                                <td className="py-2 pr-3 text-slate-400 max-w-[220px] truncate">{m.alamat}</td>
                                <td className="py-2 pr-3 font-mono text-[10px] text-slate-300 whitespace-nowrap">
                                  {formatDateTimeWib(m.created_at)}
                                </td>
                                <td className="py-2 pr-3 text-right font-mono text-[#e9c176]">
                                  {formatRupiah(m.total_amount)}
                                </td>
                                <td className="py-2 text-right whitespace-nowrap">
                                  {m.payment_status === 'paid' || p.status === 'paid' ? (
                                    <button
                                      type="button"
                                      disabled
                                      title="Peserta berstatus lunas (paid) tidak dapat dihapus"
                                      className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-500 opacity-40 cursor-not-allowed"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDeleteTarget({
                                          id: m.id,
                                          nama_lengkap: m.nama_lengkap,
                                          order_id: p.order_id,
                                          no_bib: m.no_bib,
                                          member_count: members.length,
                                        })
                                      }
                                      title={`Hapus ${m.nama_lengkap}`}
                                      className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 border border-rose-500/25 text-rose-300 cursor-pointer transition-colors"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Confirm Dialog Hapus Peserta */}
      {deleteTarget &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 font-sans"
            onClick={() => {
              if (!deletingReg) setDeleteTarget(null);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-participant-title"
              className="w-full max-w-md rounded-3xl bg-[#0d1c32] border border-rose-500/30 shadow-2xl p-6 space-y-4 text-xs text-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-rose-400" />
                </div>
                <div className="space-y-1">
                  <h3
                    id="delete-participant-title"
                    className="font-sans text-base font-bold text-white"
                  >
                    Hapus Peserta?
                  </h3>
                  <p className="text-slate-400">
                    Tindakan ini permanen dan data yang sudah dihapus tidak dapat dikembalikan.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-black/40 border border-white/10 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Nama Peserta</span>
                  <span className="font-bold text-white text-right">{deleteTarget.nama_lengkap}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Order ID</span>
                  <span className="font-mono text-[#e9c176]">{deleteTarget.order_id}</span>
                </div>
                {deleteTarget.no_bib && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">No. BIB</span>
                    <span className="font-mono font-bold text-emerald-300">
                      {deleteTarget.no_bib}
                    </span>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
                {deleteTarget.member_count <= 1
                  ? 'Karena ini adalah satu-satunya peserta pada order ini, data transaksi pembayaran terkait juga akan ikut terhapus.'
                  : `Total tagihan dan jumlah peserta pada order ini akan otomatis dihitung ulang (${deleteTarget.member_count - 1} peserta tersisa).`}
              </p>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={deletingReg}
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deletingReg}
                  onClick={handleConfirmDeleteParticipant}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deletingReg ? 'Menghapus...' : 'Ya, Hapus Peserta'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
