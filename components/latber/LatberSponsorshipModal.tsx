'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Handshake, MessageCircle, Sparkles, X } from 'lucide-react';
import { getAccentContrastColors, normalizeWhatsapp } from '@/lib/latberPricing';

interface LatberSponsorshipModalProps {
  isOpen: boolean;
  onClose: () => void;
  eventTitle: string;
  ownerWaNumber?: string | null;
  accentColor?: string | null;
}

interface SponsorshipPackage {
  id: string;
  name: string;
  priceLabel: string;
  highlight?: boolean;
  badge?: string;
  subtitle: string;
  ctaLabel: string;
  waDetail: string;
}

const SPONSORSHIP_PACKAGES: SponsorshipPackage[] = [
  {
    id: 'paket-1',
    name: 'Paket 1',
    priceLabel: 'Rp 50.000',
    subtitle: 'Hanya di web pendaftaran',
    ctaLabel: 'Pilih Paket 1',
    waDetail: 'Paket 1 (Hanya di web pendaftaran — Rp 50.000)',
  },
  {
    id: 'paket-2',
    name: 'Paket 2',
    priceLabel: 'Rp 100.000',
    subtitle: 'Web + Media Sosial',
    ctaLabel: 'Pilih Paket 2',
    waDetail: 'Paket 2 (Web + Media Sosial — Rp 100.000)',
  },
  {
    id: 'paket-3',
    name: 'Paket 3',
    priceLabel: 'Rp 250.000',
    highlight: true,
    badge: 'Populer',
    subtitle: 'All Media',
    ctaLabel: 'Pilih Paket 3',
    waDetail: 'Paket 3 (All Media — Rp 250.000)',
  },
  {
    id: 'paket-4',
    name: 'Paket 4',
    priceLabel: 'Hubungi WA',
    subtitle: 'Support Item / Barang',
    ctaLabel: 'Hubungi via WA',
    waDetail: 'Paket 4 (Support Item / Barang)',
  },
];

export default function LatberSponsorshipModal({
  isOpen,
  onClose,
  eventTitle,
  ownerWaNumber,
  accentColor,
}: LatberSponsorshipModalProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!mounted || !isOpen) return null;

  const targetWa = normalizeWhatsapp(ownerWaNumber || '6285186151653');
  const accent = getAccentContrastColors(accentColor);
  const accentBtnStyle: React.CSSProperties = {
    backgroundColor: accent.bg,
    borderColor: accent.bg,
    color: accent.text,
    boxShadow: accent.glowShadow,
    textShadow: accent.textShadow,
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 font-sans"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="latber-sponsorship-title"
        className="w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-3xl bg-[#0d1c32]/95 backdrop-blur-xl border border-white/20 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-[#0d1c32]/95 backdrop-blur-md px-6 py-5 border-b border-white/10 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-white/80">
              <Handshake className="w-3.5 h-3.5 text-[#ffd56b]" />
              <span>Open Slot Sponsorship</span>
            </div>
            <h3 id="latber-sponsorship-title" className="font-sans text-xl font-black text-white">
              Price List Sponsorship
            </h3>
            <p className="text-xs text-slate-300">
              Pilih paket kolaborasi &amp; dukungan brand untuk <strong className="text-white">{eventTitle}</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup price list sponsorship"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 2x2 Grid */}
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {SPONSORSHIP_PACKAGES.map((pkg) => {
            const waText = encodeURIComponent(
              `Halo owner/panitia ${eventTitle}, saya tertarik dengan *Sponsorship ${pkg.waDetail}*. Mohon info ketersediaan & detail kerjasamanya.`
            );
            return (
              <div
                key={pkg.id}
                className={`rounded-2xl p-5 flex flex-col justify-between gap-5 border ${
                  pkg.highlight
                    ? 'bg-white/15 border-white/40 shadow-lg'
                    : 'bg-white/[0.06] border-white/15'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans text-base font-extrabold text-white">
                      {pkg.name}
                    </span>
                    {pkg.badge && (
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border"
                        style={accentBtnStyle}
                      >
                        <Sparkles className="w-2.5 h-2.5" />
                        <span>{pkg.badge}</span>
                      </span>
                    )}
                  </div>

                  <div className="font-mono text-2xl font-black text-white drop-shadow-sm">
                    {pkg.priceLabel}
                  </div>

                  <div className="flex items-start gap-2 text-xs text-slate-100 pt-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                    <span>{pkg.subtitle}</span>
                  </div>
                </div>

                <a
                  href={`https://wa.me/${targetWa}?text=${waText}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={pkg.highlight ? accentBtnStyle : undefined}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-all ${
                    pkg.highlight
                      ? 'border-2 hover:brightness-110'
                      : 'bg-white/10 hover:bg-white/20 text-white border border-white/25'
                  }`}
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{pkg.ctaLabel}</span>
                </a>
              </div>
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
}
