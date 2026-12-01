'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Download, Award, RefreshCw, AlertCircle } from 'lucide-react';

interface PiagamCanvasCardProps {
  noBib: string;
  namaLengkap: string;
  kategori: string;
  finishTime: string | null;
  rank: number | null;
  totalCategoryFinishers?: number;
  genderRank: number | null;
  totalGenderFinishers?: number;
  status: string;
  isFinisher: boolean;
}

const TEMPLATE_WIDTH = 1024;
const TEMPLATE_HEIGHT = 731;
const RENDER_SCALE = 2; // 2048 x 1462 px HD PNG

export default function PiagamCanvasCard({
  noBib,
  namaLengkap,
  kategori,
  finishTime,
  rank,
  totalCategoryFinishers,
  genderRank,
  totalGenderFinishers,
  status,
  isFinisher,
}: PiagamCanvasCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [renderedDataUrl, setRenderedDataUrl] = useState<string>('');
  const [isRendering, setIsRendering] = useState<boolean>(true);
  const [renderError, setRenderError] = useState<string>('');

  const is12K = (kategori || '').toUpperCase().includes('12');
  const templatePath = is12K ? '/assets/trailrun/piagam-12k.jpg' : '/assets/trailrun/piagam-7k.jpg';

  useEffect(() => {
    if (!isFinisher) {
      setIsRendering(false);
      return;
    }

    let isCancelled = false;
    setIsRendering(true);
    setRenderError('');

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (isCancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      canvas.width = TEMPLATE_WIDTH * RENDER_SCALE;
      canvas.height = TEMPLATE_HEIGHT * RENDER_SCALE;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(RENDER_SCALE, RENDER_SCALE);

      // 1. Gambar template background piagam (1024x731)
      ctx.drawImage(img, 0, 0, TEMPLATE_WIDTH, TEMPLATE_HEIGHT);

      // 2. Nama Lengkap peserta di garis tengah (garis berada di y=318, x=209..814, pusat=511.5)
      const displayName = (namaLengkap || 'PESERTA').trim().toUpperCase();
      const maxNameWidth = 570;
      let nameFontSize = 31;
      ctx.font = `800 ${nameFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
      while (ctx.measureText(displayName).width > maxNameWidth && nameFontSize > 16) {
        nameFontSize -= 1;
        ctx.font = `800 ${nameFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
      }
      ctx.fillStyle = '#111827';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(displayName, 511.5, 311);

      // 3. FINISH TIME di bawah label FINISH TIME (pusat x=511.5, area kosong y=499..555)
      const timeText = finishTime || '-';
      ctx.font = '800 32px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(timeText, 511.5, 530);

      // 4. Rank Overall di bawah label Rank (pusat x=363.5, area kosong y=573..626)
      const rankText = rank
        ? totalCategoryFinishers
          ? `${rank} / ${totalCategoryFinishers}`
          : `${rank}`
        : '-';
      ctx.font = '800 26px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rankText, 363.5, 597);

      // 5. Gender Rank di bawah label Gender Rank (pusat x=633.0, area kosong y=573..626)
      const genderRankText = genderRank
        ? totalGenderFinishers
          ? `${genderRank} / ${totalGenderFinishers}`
          : `${genderRank}`
        : '-';
      ctx.font = '800 26px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      ctx.fillStyle = '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(genderRankText, 633.0, 597);

      ctx.restore();

      try {
        const dataUrl = canvas.toDataURL('image/png', 1.0);
        setRenderedDataUrl(dataUrl);
      } catch (err) {
        console.error('Canvas toDataURL error:', err);
      }
      setIsRendering(false);
    };

    img.onerror = () => {
      if (isCancelled) return;
      setRenderError('Gagal memuat template piagam.');
      setIsRendering(false);
    };

    img.src = templatePath;

    return () => {
      isCancelled = true;
    };
  }, [
    isFinisher,
    templatePath,
    namaLengkap,
    finishTime,
    rank,
    totalCategoryFinishers,
    genderRank,
    totalGenderFinishers,
  ]);

  const handleDownload = () => {
    if (!renderedDataUrl) return;
    const link = document.createElement('a');
    link.href = renderedDataUrl;
    link.download = `Piagam-PATAS-2026-${(noBib || 'PESERTA').replace(/[^a-zA-Z0-9_-]/g, '')}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!isFinisher) {
    return (
      <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-6 text-center space-y-2.5">
        <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div className="text-sm font-bold text-amber-950">
          Piagam Finisher Belum Tersedia
        </div>
        <p className="text-xs text-amber-800/90 max-w-md mx-auto leading-relaxed">
          Status hasil lomba tercatat sebagai <strong className="font-mono">{status || 'Tidak Finish'}</strong>.
          Sertifikat penghargaan resmi hanya diterbitkan untuk peserta yang menyelesaikan lomba dengan status <strong>Finished</strong>.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="text-xs uppercase font-black tracking-widest text-amber-900 flex items-center gap-2">
          <Award className="w-4 h-4 text-amber-600" />
          <span>Piagam Penghargaan Resmi ({is12K ? '12 KM' : '7.5 KM'})</span>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={!renderedDataUrl || isRendering}
          className="px-4 py-2 rounded-xl bg-[#0d1c32] hover:bg-slate-800 text-[#ffd56b] border border-[#C9A227] text-xs font-bold inline-flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download Piagam (PNG)</span>
        </button>
      </div>

      {/* Ringkasan Statistik Finisher */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-slate-50 border border-black/10 rounded-xl p-3 text-center">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
            Finish Time
          </span>
          <span className="text-sm sm:text-base font-black font-mono text-slate-900">
            {finishTime || '-'}
          </span>
        </div>
        <div className="bg-slate-50 border border-black/10 rounded-xl p-3 text-center">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
            Rank ({kategori})
          </span>
          <span className="text-sm sm:text-base font-black font-mono text-[#b45309]">
            {rank ? `#${rank}` : '-'}
            {rank && totalCategoryFinishers ? (
              <span className="text-[11px] font-semibold text-slate-500"> / {totalCategoryFinishers}</span>
            ) : null}
          </span>
        </div>
        <div className="bg-slate-50 border border-black/10 rounded-xl p-3 text-center">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
            Gender Rank
          </span>
          <span className="text-sm sm:text-base font-black font-mono text-[#b45309]">
            {genderRank ? `#${genderRank}` : '-'}
            {genderRank && totalGenderFinishers ? (
              <span className="text-[11px] font-semibold text-slate-500"> / {totalGenderFinishers}</span>
            ) : null}
          </span>
        </div>
      </div>

      {/* Pratinjau Canvas Piagam */}
      <div className="relative rounded-2xl overflow-hidden border-2 border-amber-300/80 shadow-lg bg-white">
        {isRendering && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10 text-xs font-semibold text-slate-600 gap-2">
            <RefreshCw className="w-4 h-4 text-[#C9A227] animate-spin" />
            <span>Menyiapkan Piagam...</span>
          </div>
        )}
        {renderError && (
          <div className="p-6 text-center text-xs text-rose-600 font-semibold">{renderError}</div>
        )}
        <canvas
          ref={canvasRef}
          className="w-full h-auto block"
        />
      </div>
    </div>
  );
}
