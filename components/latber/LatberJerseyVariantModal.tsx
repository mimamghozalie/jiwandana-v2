'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Shirt, X } from 'lucide-react';
import { getAccentContrastColors, type LatberJerseyVariant } from '@/lib/latberPricing';

interface LatberJerseyVariantModalProps {
  isOpen: boolean;
  onClose: () => void;
  jerseyTypeLabel: string;
  variants: LatberJerseyVariant[];
  selectedVariantLabel?: string | null;
  onSelectVariant: (variant: LatberJerseyVariant) => void;
  accentColor?: string | null;
}

export default function LatberJerseyVariantModal({
  isOpen,
  onClose,
  jerseyTypeLabel,
  variants,
  selectedVariantLabel,
  onSelectVariant,
  accentColor,
}: LatberJerseyVariantModalProps) {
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

  const accent = getAccentContrastColors(accentColor);
  const accentStyle: React.CSSProperties = {
    backgroundColor: accent.bg,
    borderColor: accent.bg,
    color: accent.text,
    boxShadow: accent.glowShadow,
    textShadow: accent.textShadow,
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 font-sans"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="jersey-variant-modal-title"
        className="w-full max-w-3xl max-h-[88vh] overflow-y-auto overscroll-contain rounded-3xl bg-[#0d1c32]/95 backdrop-blur-xl border border-white/20 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-[#0d1c32]/95 backdrop-blur-md px-4 py-3.5 sm:px-6 sm:py-5 border-b border-white/10 flex items-start justify-between gap-3 sm:gap-4">
          <div className="space-y-0.5 sm:space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-white/80">
              <Shirt className="w-3.5 h-3.5 text-[#ffd56b]" />
              <span>Pilih Varian Jersey</span>
            </div>
            <h3 id="jersey-variant-modal-title" className="font-sans text-lg sm:text-xl font-black text-white">
              {jerseyTypeLabel}
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-300">
              Klik salah satu gambar varian di bawah untuk memilih desain/warna jersey.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pilihan jersey"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Grid Varian */}
        <div
          className={`p-4 sm:p-6 grid grid-cols-1 gap-3 sm:gap-4 ${
            variants.length >= 2 ? 'sm:grid-cols-2' : ''
          }`}
        >
          {variants.map((v) => {
            const isSelected =
              Boolean(selectedVariantLabel) &&
              selectedVariantLabel!.toLowerCase() === v.label.toLowerCase();
            return (
              <div
                key={v.key}
                className={`rounded-2xl overflow-hidden border-2 transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'border-white/70 bg-white/15 shadow-xl'
                    : 'border-white/15 bg-white/[0.06] hover:border-white/40'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectVariant(v);
                    onClose();
                  }}
                  className="relative w-full bg-black/35 flex items-center justify-center p-1 sm:p-4 sm:aspect-[4/3] cursor-pointer group"
                >
                  <img
                    src={v.image_url}
                    alt={`${jerseyTypeLabel} ${v.label}`}
                    className="w-auto max-w-full h-auto max-h-[390px] sm:max-h-full object-contain group-hover:scale-105 transition-transform duration-200"
                  />
                  {isSelected && (
                    <span
                      className="absolute top-2 right-2 sm:top-3 sm:right-3 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-extrabold inline-flex items-center gap-1 border"
                      style={accentStyle}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Dipilih</span>
                    </span>
                  )}
                </button>

                <div className="px-3.5 py-2.5 sm:p-4 flex items-center justify-between gap-3 border-t border-white/10">
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      {jerseyTypeLabel}
                    </div>
                    <div className="text-sm sm:text-base font-black text-white font-mono truncate">
                      {v.label}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectVariant(v);
                      onClose();
                    }}
                    style={accentStyle}
                    className="px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-extrabold border-2 hover:brightness-110 transition-all cursor-pointer shrink-0"
                  >
                    {isSelected ? 'Terpilih' : `Pilih ${v.label}`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
}
