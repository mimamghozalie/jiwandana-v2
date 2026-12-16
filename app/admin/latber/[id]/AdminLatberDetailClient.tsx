'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  DollarSign,
  ExternalLink,
  RefreshCw,
  Settings,
  Shirt,
  Users,
} from 'lucide-react';
import {
  DEFAULT_LATBER_EXTRA_XL_FEE,
  LATBER_MAX_XL_SIZE,
  normalizeAccentColor,
  normalizeBannerBgColor,
  normalizeBannerFit,
  type LatberEventRecord,
  type LatberPricingRule,
} from '@/lib/latberPricing';
import LatberInfoTab from './tabs/LatberInfoTab';
import LatberPricingTab from './tabs/LatberPricingTab';
import LatberRegistrationsTab from './tabs/LatberRegistrationsTab';
import LatberJerseyResultTab from './tabs/LatberJerseyResultTab';
import LatberPaymentStatsTab from './tabs/LatberPaymentStatsTab';
import type { TabKey } from './tabs/types';

interface AdminLatberDetailClientProps {
  eventId: string;
}

const VALID_TABS: TabKey[] = ['info', 'pricing', 'registrations', 'jersey', 'stats'];

function ensureCustomSizeRule(loadedRules: LatberPricingRule[]): LatberPricingRule[] {
  const hasCustomRule = loadedRules.some(
    (r) => r.rule_type === 'jersey_size' && r.item_key === 'CUSTOM'
  );
  if (hasCustomRule) return loadedRules;
  return [
    ...loadedRules,
    {
      rule_type: 'jersey_size',
      item_key: 'CUSTOM',
      label: `Custom (XXL-${LATBER_MAX_XL_SIZE}XL)`,
      amount: DEFAULT_LATBER_EXTRA_XL_FEE,
      is_enabled: true,
      sort_order: 6,
    },
  ];
}

export default function AdminLatberDetailClient({ eventId }: AdminLatberDetailClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tabParam = searchParams.get('tab') as TabKey | null;
  const activeTab: TabKey =
    tabParam && VALID_TABS.includes(tabParam) ? tabParam : 'info';

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [event, setEvent] = useState<LatberEventRecord | null>(null);
  const [rules, setRules] = useState<LatberPricingRule[]>([]);

  const [payments, setPayments] = useState<any[]>([]);
  const [registrations, setRegistrations] = useState<any[]>([]);
  const [loadingRegs, setLoadingRegs] = useState(false);
  const [generateBibOnPaid, setGenerateBibOnPaid] = useState(true);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/latber/${eventId}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);
      setEvent(json.data.event);
      setGenerateBibOnPaid(json.data.event?.auto_generate_bib !== false);
      setRules(ensureCustomSizeRule(json.data.rules || []));
    } catch (err: any) {
      showToast('error', err.message || 'Gagal memuat detail event.');
    } finally {
      setLoading(false);
    }
  }, [eventId, showToast]);

  const fetchRegistrations = useCallback(async () => {
    setLoadingRegs(true);
    try {
      const res = await fetch(`/api/admin/latber/${eventId}/registrations`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);
      setPayments(json.data.payments || []);
      setRegistrations(json.data.registrations || []);
    } catch (err: any) {
      showToast('error', err.message || 'Gagal memuat data pendaftar.');
    } finally {
      setLoadingRegs(false);
    }
  }, [eventId, showToast]);

  useEffect(() => {
    fetchDetail();
    fetchRegistrations();
  }, [fetchDetail, fetchRegistrations]);

  const handleSelectTab = (tab: TabKey) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', tab);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    if (tab === 'registrations' || tab === 'jersey' || tab === 'stats') {
      fetchRegistrations();
    }
  };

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
      setRules(ensureCustomSizeRule(json.data.rules || []));
      showToast('success', 'Aturan biaya dinamis berhasil diperbarui.');
    } catch (err: any) {
      showToast('error', err.message || 'Gagal menyimpan aturan biaya.');
    } finally {
      setSaving(false);
    }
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
          <h1 className="font-sans text-2xl sm:text-3xl font-bold text-white tracking-tight">
            {event.title}
          </h1>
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
          onClick={() => handleSelectTab('info')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'info' ? 'bg-[#e9c176] text-[#0d1c32]' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>Info &amp; Pembayaran</span>
        </button>
        <button
          type="button"
          onClick={() => handleSelectTab('pricing')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'pricing' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
          }`}
        >
          <DollarSign className="w-4 h-4" />
          <span>Biaya Dinamis</span>
        </button>
        <button
          type="button"
          onClick={() => handleSelectTab('registrations')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'registrations' ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Pendaftar &amp; Bukti ({registrations.length})</span>
        </button>
        <button
          type="button"
          onClick={() => handleSelectTab('jersey')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'jersey' ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Shirt className="w-4 h-4" />
          <span>Jersey Result</span>
        </button>
        <button
          type="button"
          onClick={() => handleSelectTab('stats')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'stats' ? 'bg-violet-500 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>Payment Stats</span>
        </button>
      </div>

      {/* Konten Tab */}
      {activeTab === 'info' && (
        <LatberInfoTab
          event={event}
          setEvent={setEvent}
          saving={saving}
          onSave={handleSaveEvent}
        />
      )}

      {activeTab === 'pricing' && (
        <LatberPricingTab
          event={event}
          setEvent={setEvent}
          rules={rules}
          setRules={setRules}
          saving={saving}
          onSaveRules={handleSaveRules}
        />
      )}

      {activeTab === 'registrations' && (
        <LatberRegistrationsTab
          eventId={eventId}
          event={event}
          rules={rules}
          payments={payments}
          registrations={registrations}
          loadingRegs={loadingRegs}
          generateBibOnPaid={generateBibOnPaid}
          setGenerateBibOnPaid={setGenerateBibOnPaid}
          onRefresh={fetchRegistrations}
          showToast={showToast}
        />
      )}

      {activeTab === 'jersey' && (
        <LatberJerseyResultTab
          event={event}
          rules={rules}
          registrations={registrations}
          loadingRegs={loadingRegs}
          onRefresh={fetchRegistrations}
          showToast={showToast}
        />
      )}

      {activeTab === 'stats' && (
        <LatberPaymentStatsTab
          event={event}
          rules={rules}
          payments={payments}
          registrations={registrations}
          loadingRegs={loadingRegs}
          onRefresh={fetchRegistrations}
        />
      )}
    </div>
  );
}
