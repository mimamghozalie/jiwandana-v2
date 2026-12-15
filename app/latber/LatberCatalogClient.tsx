'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, MapPin, ArrowRight, RefreshCw, AlertCircle, Users, Shirt } from 'lucide-react';
import {
  formatRupiah,
  normalizeBannerBgColor,
  normalizeBannerFit,
  type LatberBannerFit,
} from '@/lib/latberPricing';
import LatberPromoFooter from '@/components/latber/LatberPromoFooter';

interface LatberCatalogItem {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  event_date: string | null;
  location: string | null;
  banner_url: string | null;
  banner_bg_color?: string | null;
  banner_fit?: LatberBannerFit | null;
  starting_price: number;
  payment_mode: string;
  quota: {
    remaining_latber: number | null;
    remaining_jersey: number | null;
    latber_full: boolean;
    jersey_full: boolean;
  };
  registration_status: {
    isOpen: boolean;
    reason?: string;
  };
}

export default function LatberCatalogClient() {
  const [events, setEvents] = useState<LatberCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/latber', { cache: 'no-store' });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.message || 'Gagal memuat daftar Latber.');
        }
        setEvents(json.data || []);
      } catch (err: any) {
        setErrorMsg(err.message || 'Terjadi kesalahan saat memuat data.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return (
    <div className="relative min-h-screen bg-[#0d1c32] text-slate-900 font-sans overflow-hidden pt-14 sm:pt-20 pb-10 sm:pb-12 px-4 sm:px-6 flex flex-col">
      {/* Full-Page WebP Mountain Background */}
      <img
        src="/assets/latber-hero-bg.webp"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0d1c32]/70 via-[#0d1c32]/40 to-[#06111e]/75 pointer-events-none" />

      <div className="relative z-10 w-full max-w-5xl mx-auto space-y-10 flex-1 flex flex-col">
        {/* Hero */}
        <div className="max-w-2xl mx-auto text-center space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#C9A227]/25 backdrop-blur-sm border border-[#ffd56b]/50 text-[#ffd56b] text-[11px] font-extrabold uppercase tracking-widest shadow-sm">
            Latber Series
          </div>
          <h1 className="font-sans text-3xl sm:text-5xl font-black tracking-tight text-white drop-shadow-md">
            Info Latihan Bersama Trailrun
          </h1>
          <p className="text-sm sm:text-base text-slate-100/90 leading-relaxed drop-shadow-sm">
            Pilih seri Latihan Bersama yang sedang dibuka. Tersedia paket Latber, Jersey Only, bundling Latber + Jersey, serta pendaftaran komunitas minimal 5 peserta melalui Excel.
          </p>
        </div>

        {/* Loading */}
        {loading && (
          <div className="rounded-3xl bg-white/95 backdrop-blur-md border border-white/40 shadow-2xl py-16 flex flex-col items-center gap-3 text-slate-600">
            <RefreshCw className="w-7 h-7 text-[#C9A227] animate-spin" />
            <span className="text-xs font-semibold">Memuat jadwal Latber...</span>
          </div>
        )}

        {/* Error */}
        {!loading && errorMsg && (
          <div className="rounded-2xl bg-amber-50/95 backdrop-blur-md border border-amber-200 p-5 text-xs text-amber-900 flex items-start gap-2.5 shadow-xl">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Empty */}
        {!loading && !errorMsg && events.length === 0 && (
          <div className="rounded-3xl bg-white/95 backdrop-blur-md border border-white/40 p-12 text-center space-y-2 shadow-2xl">
            <p className="text-base font-bold text-slate-900">Belum Ada Seri Latber Aktif</p>
            <p className="text-xs text-slate-500">Pantau terus halaman ini untuk jadwal Latber berikutnya.</p>
          </div>
        )}

        {/* Grid Events */}
        {!loading && !errorMsg && events.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="rounded-3xl bg-white/95 backdrop-blur-md border border-white/40 overflow-hidden shadow-2xl hover:shadow-[0_25px_50px_-12px_rgba(0,0,0,0.45)] transition-all flex flex-col"
              >
                {ev.banner_url ? (() => {
                  const bgColor = normalizeBannerBgColor(ev.banner_bg_color);
                  const fit = normalizeBannerFit(ev.banner_fit);
                  return (
                    <div
                      className={`relative h-48 overflow-hidden ${fit === 'contain' ? 'flex items-center justify-center p-5 sm:p-6' : ''
                        }`}
                      style={{ backgroundColor: bgColor }}
                    >
                      <img
                        src={ev.banner_url}
                        alt={ev.title}
                        className={
                          fit === 'contain'
                            ? 'max-w-full max-h-full object-contain'
                            : 'w-full h-full object-cover'
                        }
                      />
                      <span
                        className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-bold backdrop-blur-sm border ${ev.registration_status.isOpen
                          ? 'bg-emerald-950/75 text-emerald-200 border-emerald-400/40'
                          : 'bg-slate-950/75 text-slate-200 border-white/20'
                          }`}
                      >
                        {ev.registration_status.isOpen ? 'Pendaftaran Dibuka' : 'Ditutup'}
                      </span>
                    </div>
                  );
                })() : (
                  <div className="h-32 bg-gradient-to-br from-[#0d1c32] via-[#152b4a] to-[#0d1c32] p-6 flex items-end justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-widest text-[#ffd56b]">
                      Latber Series
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${ev.registration_status.isOpen
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                        : 'bg-white/10 text-slate-300 border border-white/20'
                        }`}
                    >
                      {ev.registration_status.isOpen ? 'Pendaftaran Dibuka' : 'Ditutup'}
                    </span>
                  </div>
                )}

                <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                  <div className="space-y-3">
                    <h2 className="font-sans text-xl font-black text-slate-900">{ev.title}</h2>
                    {ev.description && (
                      <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                        {ev.description}
                      </p>
                    )}

                    <div className="space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-[#C9A227] shrink-0" />
                        <span>
                          {ev.event_date
                            ? new Date(ev.event_date).toLocaleDateString('id-ID', {
                              weekday: 'long',
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })
                            : 'Tanggal segera diumumkan'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-[#C9A227] shrink-0" />
                        <span>{ev.location || 'Lokasi segera diumumkan'}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold">
                      {ev.quota.remaining_latber !== null && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                          <Users className="w-3.5 h-3.5 text-[#C9A227]" />
                          <span>
                            {ev.quota.latber_full
                              ? 'Kuota Latber Penuh'
                              : `Sisa ${ev.quota.remaining_latber} slot Latber`}
                          </span>
                        </span>
                      )}
                      {ev.quota.remaining_jersey !== null && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                          <Shirt className="w-3.5 h-3.5 text-[#C9A227]" />
                          <span>
                            {ev.quota.jersey_full
                              ? 'Kuota Jersey Penuh'
                              : `Sisa ${ev.quota.remaining_jersey} pcs Jersey`}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-black/5 flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">
                        Mulai dari
                      </span>
                      <span className="text-lg font-black font-mono text-[#9c7811]">
                        {ev.payment_mode === 'free' || ev.starting_price === 0
                          ? 'GRATIS'
                          : formatRupiah(ev.starting_price)}
                      </span>
                    </div>

                    <Link
                      href={`/latber/${ev.slug}`}
                      className="px-5 py-2.5 rounded-xl bg-[#0d1c32] hover:bg-slate-800 text-[#ffd56b] border border-[#C9A227] text-xs font-extrabold inline-flex items-center gap-2 transition-all"
                    >
                      <span>{ev.registration_status.isOpen ? 'Daftar Sekarang' : 'Lihat Detail'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-auto pt-4">
          <LatberPromoFooter variant="dark" />
        </div>
      </div>
    </div>
  );
}
