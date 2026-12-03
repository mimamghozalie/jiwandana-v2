'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Download, Award, RefreshCw, AlertCircle, Share2, Info } from 'lucide-react';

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

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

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
  const [renderedBlob, setRenderedBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [isRendering, setIsRendering] = useState<boolean>(true);
  const [renderError, setRenderError] = useState<string>('');
  const [canShareFiles, setCanShareFiles] = useState<boolean>(false);
  const [isInAppBrowser, setIsInAppBrowser] = useState<boolean>(false);
  const [downloadHint, setDownloadHint] = useState<string>('');

  const is12K = (kategori || '').toUpperCase().includes('12');
  const templatePath = is12K ? '/assets/trailrun/piagam-12k.jpg' : '/assets/trailrun/piagam-7k.jpg';
  const fileName = `Piagam-PATAS-2026-${(noBib || 'PESERTA').replace(/[^a-zA-Z0-9_-]/g, '')}.png`;

  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    const ua = navigator.userAgent || '';
    const inApp = /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|;\s*wv\)/i.test(ua);
    setIsInAppBrowser(inApp);

    try {
      if (typeof navigator.canShare === 'function' && typeof File !== 'undefined') {
        const probe = new File([new Uint8Array([137, 80, 78, 71])], 'probe.png', { type: 'image/png' });
        setCanShareFiles(navigator.canShare({ files: [probe] }));
      }
    } catch {
      setCanShareFiles(false);
    }
  }, []);

  useEffect(() => {
    if (!isFinisher) {
      setIsRendering(false);
      return;
    }

    let isCancelled = false;
    let createdUrl = '';
    setIsRendering(true);
    setRenderError('');
    setRenderedBlob(null);
    setPreviewUrl('');

    const img = new Image();
    img.onload = () => {
      if (isCancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;

      canvas.width = TEMPLATE_WIDTH * RENDER_SCALE;
      canvas.height = TEMPLATE_HEIGHT * RENDER_SCALE;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setRenderError('Browser tidak mendukung pembuatan gambar piagam.');
        setIsRendering(false);
        return;
      }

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

      const commitBlob = (blob: Blob) => {
        if (isCancelled) return;
        createdUrl = URL.createObjectURL(blob);
        setRenderedBlob(blob);
        setPreviewUrl(createdUrl);
        setIsRendering(false);
      };

      try {
        if (typeof canvas.toBlob === 'function') {
          canvas.toBlob((blob) => {
            if (isCancelled) return;
            if (blob) {
              commitBlob(blob);
              return;
            }
            try {
              const fallbackDataUrl = canvas.toDataURL('image/png', 1.0);
              commitBlob(dataUrlToBlob(fallbackDataUrl));
            } catch (err) {
              console.error('Canvas fallback export error:', err);
              setRenderError('Gagal memproses file gambar piagam di perangkat ini.');
              setIsRendering(false);
            }
          }, 'image/png');
        } else {
          const fallbackDataUrl = canvas.toDataURL('image/png', 1.0);
          commitBlob(dataUrlToBlob(fallbackDataUrl));
        }
      } catch (err) {
        console.error('Canvas export error:', err);
        setRenderError('Gagal menyiapkan gambar piagam untuk diunduh.');
        setIsRendering(false);
      }
    };

    img.onerror = () => {
      if (isCancelled) return;
      setRenderError('Gagal memuat template piagam.');
      setIsRendering(false);
    };

    img.src = templatePath;

    return () => {
      isCancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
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

  const triggerBlobDownload = (blob: Blob) => {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();

    // Tunda pembersihan node & revoke URL agar browser mobile sempat memproses unduhan asinkron
    window.setTimeout(() => {
      link.remove();
    }, 1500);
    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 15000);
  };

  const handleShareSave = async () => {
    if (!renderedBlob) return;
    try {
      const file = new File([renderedBlob], fileName, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Piagam PATAS 2026 - ${noBib}`,
          text: `Piagam Resmi Finisher PATAS 2026 atas nama ${namaLengkap} (${noBib})`,
        });
        return;
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      console.error('Share image error:', err);
    }
    triggerBlobDownload(renderedBlob);
  };

  const handleDownload = async () => {
    if (!renderedBlob) return;

    // Pada in-app browser / WebView (WhatsApp, Instagram, dll.), <a download> sering diblokir;
    // utamakan Web Share sheet jika didukung agar user bisa langsung Simpan Gambar ke Galeri.
    if (isInAppBrowser && canShareFiles) {
      await handleShareSave();
      return;
    }

    triggerBlobDownload(renderedBlob);

    if (isInAppBrowser) {
      setDownloadHint(
        'Jika file tidak otomatis terunduh di browser aplikasi (WhatsApp/IG), tekan & tahan gambar piagam di bawah lalu pilih "Simpan Gambar", atau buka halaman ini di Chrome/Safari.'
      );
    }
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="text-xs uppercase font-black tracking-widest text-amber-900 flex items-center gap-2">
          <Award className="w-4 h-4 text-amber-600" />
          <span>Piagam Penghargaan Resmi ({is12K ? '12 KM' : '7.5 KM'})</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!renderedBlob || isRendering}
            className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-[#0d1c32] hover:bg-slate-800 text-[#ffd56b] border border-[#C9A227] text-xs font-bold inline-flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Piagam (PNG)</span>
          </button>

          {canShareFiles && (
            <button
              type="button"
              onClick={handleShareSave}
              disabled={!renderedBlob || isRendering}
              className="px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer disabled:opacity-50"
              title="Simpan ke Galeri / Bagikan lewat menu HP"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Simpan / Share</span>
            </button>
          )}
        </div>
      </div>

      {(isInAppBrowser || downloadHint) && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-[11px] text-amber-900 flex items-start gap-2 leading-relaxed">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            {downloadHint ||
              'Membuka dari browser HP/WhatsApp? Anda dapat menekan "Simpan / Share" atau tekan & tahan gambar piagam di bawah untuk menyimpan langsung ke galeri.'}
          </span>
        </div>
      )}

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

      {/* Pratinjau Gambar Piagam (<img> agar mendukung tekan-tahan Simpan Gambar di semua browser mobile) */}
      <div className="relative rounded-2xl overflow-hidden border-2 border-amber-300/80 shadow-lg bg-white min-h-[200px]">
        {isRendering && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10 text-xs font-semibold text-slate-600 gap-2">
            <RefreshCw className="w-4 h-4 text-[#C9A227] animate-spin" />
            <span>Menyiapkan Piagam...</span>
          </div>
        )}
        {renderError && (
          <div className="p-6 text-center text-xs text-rose-600 font-semibold">{renderError}</div>
        )}
        <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
        {previewUrl && (
          <img
            src={previewUrl}
            alt={`Piagam Penghargaan PATAS 2026 - ${namaLengkap} (${noBib})`}
            className="w-full h-auto block"
          />
        )}
      </div>
    </div>
  );
}
