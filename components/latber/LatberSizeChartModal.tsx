'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ExternalLink, Ruler, X } from 'lucide-react';
import { getAccentContrastColors } from '@/lib/latberPricing';

type SizeChartGenderTab = 'Laki-laki' | 'Perempuan';

interface LatberSizeChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedGender?: 'Laki-laki' | 'Perempuan' | '';
  maleUrl?: string | null;
  femaleUrl?: string | null;
  fallbackUrl?: string | null;
  accentColor?: string | null;
}

export default function LatberSizeChartModal({
  isOpen,
  onClose,
  selectedGender,
  maleUrl,
  femaleUrl,
  fallbackUrl,
  accentColor,
}: LatberSizeChartModalProps) {
  const [mounted, setMounted] = useState(false);

  const resolvedMaleUrl = maleUrl?.trim() || fallbackUrl?.trim() || null;
  const resolvedFemaleUrl = femaleUrl?.trim() || fallbackUrl?.trim() || null;
  const showTabs = Boolean(
    resolvedMaleUrl && resolvedFemaleUrl && resolvedMaleUrl !== resolvedFemaleUrl
  );

  const getInitialTab = (): SizeChartGenderTab => {
    if (selectedGender === 'Perempuan' && resolvedFemaleUrl) return 'Perempuan';
    if (selectedGender === 'Laki-laki' && resolvedMaleUrl) return 'Laki-laki';
    // Default saat jenis kelamin belum dipilih: Laki-laki (jika tersedia)
    return resolvedMaleUrl ? 'Laki-laki' : 'Perempuan';
  };

  const [activeTab, setActiveTab] = useState<SizeChartGenderTab>(getInitialTab);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(getInitialTab());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, selectedGender, resolvedMaleUrl, resolvedFemaleUrl]);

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

  const activeUrl =
    activeTab === 'Perempuan'
      ? resolvedFemaleUrl || resolvedMaleUrl
      : resolvedMaleUrl || resolvedFemaleUrl;

  if (!activeUrl) return null;

  const accent = getAccentContrastColors(accentColor);
  const activeTabStyle: React.CSSProperties = {
    backgroundColor: accent.bg,
    borderColor: accent.bg,
    color: accent.text,
    boxShadow: accent.glowShadow,
    textShadow: accent.textShadow,
  };

  const modalTitle = showTabs
    ? `Size Chart Jersey — ${activeTab}`
    : maleUrl?.trim()
      ? 'Size Chart Jersey — Laki-laki'
      : femaleUrl?.trim()
        ? 'Size Chart Jersey — Perempuan'
        : 'Size Chart Jersey';

  return createPortal(
    <div
      className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 font-sans"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="size-chart-modal-title"
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto overscroll-contain rounded-3xl bg-[#0d1c32]/95 backdrop-blur-xl border border-white/20 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-[#0d1c32]/95 backdrop-blur-md px-4 py-3.5 sm:px-6 sm:py-4 border-b border-white/10 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-0.5">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-white/80">
                <Ruler className="w-3.5 h-3.5 text-[#ffd56b]" />
                <span>Panduan Ukuran</span>
              </div>
              <h3 id="size-chart-modal-title" className="font-sans text-lg sm:text-xl font-black text-white">
                {modalTitle}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup size chart"
              className="p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {showTabs && (
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-white/5 border border-white/10">
              {(['Laki-laki', 'Perempuan'] as const).map((gender) => {
                const isActive = activeTab === gender;
                return (
                  <button
                    key={gender}
                    type="button"
                    onClick={() => setActiveTab(gender)}
                    style={isActive ? activeTabStyle : undefined}
                    className={`py-2 px-3 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                      isActive
                        ? 'shadow-sm'
                        : 'border-transparent text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {gender}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Konten Gambar */}
        <div className="p-4 sm:p-6 space-y-3">
          <div className="rounded-2xl overflow-hidden bg-black/40 border border-white/10 flex items-center justify-center p-2 sm:p-3">
            <img
              src={activeUrl}
              alt={modalTitle}
              className="w-auto max-w-full h-auto max-h-[65vh] object-contain rounded-xl"
            />
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap text-xs text-slate-300">
            <span>Pastikan ukuran jersey sudah sesuai sebelum mendaftar.</span>
            <a
              href={activeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-bold text-[#ffd56b] hover:underline"
            >
              <span>Buka Ukuran Penuh</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
