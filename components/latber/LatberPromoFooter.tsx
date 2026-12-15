'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Megaphone, MessageCircle, Sparkles, Tag, X } from 'lucide-react';

interface LatberPromoFooterProps {
  variant?: 'dark' | 'light';
}

interface PromoPackage {
  id: string;
  name: string;
  priceLabel: string;
  priceSuffix?: string;
  highlight?: boolean;
  badge?: string;
  description: string;
  features: string[];
  waMessage: string;
}

const PROMO_WA_NUMBER = '6285186151653';

const PROMO_PACKAGES: PromoPackage[] = [
  {
    id: 'basic',
    name: 'Paket Basic',
    priceLabel: 'Rp 10.000',
    priceSuffix: '/ event',
    description: 'Cocok untuk publikasi cepat acara atau jadwal Latber komunitas.',
    features: [
      'Upload & tayang info acara di /latber',
      'Link pendaftaran khusus event',
      'Tombol konfirmasi WhatsApp panitia',
    ],
    waMessage:
      'Halo Jiwandana, saya ingin memilih *Paket Basic (Rp 10.000)* untuk upload & promosi acara di /latber. Mohon info selanjutnya.',
  },
  {
    id: 'lengkap',
    name: 'Paket Lengkap',
    priceLabel: 'Rp 50.000',
    priceSuffix: '/ event',
    highlight: true,
    badge: 'Populer',
    description: 'Solusi lengkap untuk Latber & event komunitas siap jalan.',
    features: [
      'Semua fitur Paket Basic',
      'Include BIB (template / nomor BIB peserta)',
      'Form pendaftaran dinamis & bulk Excel',
    ],
    waMessage:
      'Halo Jiwandana, saya ingin memilih *Paket Lengkap (Rp 50.000 — Include BIB)* untuk upload & promosi acara di /latber. Mohon info selanjutnya.',
  },
  {
    id: 'custom',
    name: 'Paket Custom',
    priceLabel: 'Hubungi Admin',
    description: 'Disesuaikan dengan kebutuhan skala event & fitur khusus komunitasmu.',
    features: [
      'Semua fitur Paket Lengkap',
      'Fitur lanjutan (race result, e-piagam, payment gateway, dll.)',
      'Diskusi & penawaran harga fleksibel',
    ],
    waMessage:
      'Halo Jiwandana, saya ingin konsultasi *Paket Custom* untuk upload & pengelolaan acara di /latber. Mohon info lebih lanjut.',
  },
];

export default function LatberPromoFooter({ variant = 'dark' }: LatberPromoFooterProps) {
  const isDark = variant === 'dark';
  const [isPriceListOpen, setIsPriceListOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isPriceListOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsPriceListOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isPriceListOpen]);

  return (
    <>
      <footer className="w-full pt-8 sm:pt-10">
        <div
          className={`rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-2xl border ${
            isDark
              ? 'bg-[#0d1c32]/80 backdrop-blur-md border-[#C9A227]/35 text-white'
              : 'bg-gradient-to-br from-[#0d1c32] via-[#132946] to-[#0a1526] border-[#C9A227]/30 text-white'
          }`}
        >
          <div className="space-y-1.5 max-w-xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#C9A227]/20 border border-[#ffd56b]/40 text-[#ffd56b] text-[10px] font-extrabold uppercase tracking-widest">
              <Megaphone className="w-3 h-3" />
              <span>Promosi Acara</span>
            </div>
            <h2 className="font-sans text-lg sm:text-xl font-black tracking-tight text-white">
              Ingin Acara atau Latber Kamu Tayang di Sini?
            </h2>
            <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed">
              Promosikan &amp; upload acara komunitasmu bersama Jiwandana{' '}
              <span className="font-extrabold text-[#ffd56b] font-mono">mulai dari Rp 10.000</span>.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsPriceListOpen(true)}
            className="px-5 py-3 rounded-xl bg-[#C9A227] hover:bg-[#dfb638] text-[#0d1c32] text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shrink-0 shadow-lg transition-all cursor-pointer"
          >
            <Tag className="w-4 h-4" />
            <span>Lihat Price List</span>
          </button>
        </div>

        <p
          className={`text-center text-[11px] mt-5 font-sans ${
            isDark ? 'text-slate-200/75 drop-shadow-sm' : 'text-slate-500'
          }`}
        >
          © 2026 JIWANDANA Event Organizer
        </p>
      </footer>

      {/* Modal Price List (via Portal agar tidak terpotong overflow-hidden) */}
      {mounted &&
        isPriceListOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 font-sans"
            onClick={() => setIsPriceListOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="latber-pricelist-title"
              className="w-full max-w-4xl max-h-[85vh] overflow-y-auto rounded-3xl bg-[#0d1c32] border border-[#C9A227]/40 text-white shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="sticky top-0 z-10 bg-[#0d1c32]/95 backdrop-blur-md px-6 py-5 border-b border-white/10 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-[#ffd56b]">
                    <Tag className="w-3.5 h-3.5" />
                    <span>Price List Promosi Acara</span>
                  </div>
                  <h3 id="latber-pricelist-title" className="font-sans text-xl font-black text-white">
                    Pilihan Paket Upload Acara
                  </h3>
                  <p className="text-xs text-slate-300">
                    Pilih paket sesuai kebutuhan acara atau Latber komunitasmu.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPriceListOpen(false)}
                  aria-label="Tutup price list"
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Cards */}
              <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                {PROMO_PACKAGES.map((pkg) => (
                  <div
                    key={pkg.id}
                    className={`rounded-2xl p-5 flex flex-col justify-between gap-5 border ${
                      pkg.highlight
                        ? 'bg-gradient-to-br from-[#162d4d] to-[#0f213b] border-[#C9A227] shadow-lg shadow-[#C9A227]/10'
                        : 'bg-white/[0.04] border-white/15'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-sans text-base font-extrabold text-white">
                          {pkg.name}
                        </span>
                        {pkg.badge && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#C9A227]/25 border border-[#ffd56b]/50 text-[#ffd56b] text-[10px] font-extrabold uppercase tracking-wider">
                            <Sparkles className="w-2.5 h-2.5" />
                            <span>{pkg.badge}</span>
                          </span>
                        )}
                      </div>

                      <div>
                        <span className="font-mono text-2xl font-black text-[#ffd56b]">
                          {pkg.priceLabel}
                        </span>
                        {pkg.priceSuffix && (
                          <span className="text-[11px] text-slate-400 ml-1.5">{pkg.priceSuffix}</span>
                        )}
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">{pkg.description}</p>

                      <ul className="space-y-2 pt-1 text-xs text-slate-100">
                        {pkg.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <a
                      href={`https://wa.me/${PROMO_WA_NUMBER}?text=${encodeURIComponent(pkg.waMessage)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`w-full py-2.5 px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-all ${
                        pkg.highlight
                          ? 'bg-[#C9A227] hover:bg-[#dfb638] text-[#0d1c32] shadow-md'
                          : 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
                      }`}
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{pkg.id === 'custom' ? 'Konsultasi via WA' : `Pilih ${pkg.name}`}</span>
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
