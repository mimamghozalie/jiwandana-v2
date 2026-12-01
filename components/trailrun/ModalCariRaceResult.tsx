'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Trophy,
  X,
  RefreshCw,
  ArrowRight,
  Clock,
  Award,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';

interface SearchResultItem {
  id: string | number;
  no_bib: string;
  nama: string;
  nama_bib?: string | null;
  kategori: string;
  gender: string;
  time: string | null;
  status: string;
  is_finisher: boolean;
  rank: number | null;
  gender_rank: number | null;
}

interface ModalCariRaceResultProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ModalCariRaceResult({ isOpen, onClose }: ModalCariRaceResultProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Sinkronisasi native <dialog> dengan state isOpen
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
      // Focus ke input pencarian saat modal dibuka
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Fallback light-dismiss bagi browser tanpa support HTMLDialogElement.closedBy
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, []);

  // Pencarian dengan debounce
  useEffect(() => {
    if (!isOpen) return;

    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setTotalMatches(0);
      setHasSearched(false);
      setErrorMsg('');
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const res = await fetch(
          `/api/trailrun/patas-result?search=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.message || 'Gagal mencari data hasil lomba.');
        }
        setResults(json.data || []);
        setTotalMatches(json.total || 0);
        setHasSearched(true);
      } catch (err: any) {
        if (err.name === 'AbortError') return;
        setErrorMsg(err.message || 'Terjadi kesalahan saat mencari peserta.');
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, isOpen]);

  const handleClose = () => {
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Jika hanya ada 1 hasil persis, langsung arahkan ke halaman result
    if (results.length === 1) {
      window.location.href = `/trailrun/patas-2026/result?no_bib=${encodeURIComponent(
        results[0].no_bib
      )}`;
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as any)}
      aria-labelledby={titleId}
      onClose={handleClose}
      className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-3xl bg-[#0a1424] text-white border border-[#C9A227]/40 shadow-2xl p-0 overflow-hidden backdrop:bg-black/80 font-sans antialiased"
    >
      {/* Header Modal */}
      <div className="p-5 sm:p-6 border-b border-white/10 bg-gradient-to-r from-[#0d1c32] to-[#081220] flex items-start justify-between gap-4 font-sans">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C9A227]/15 border border-[#C9A227]/40 text-[#ffd56b] text-[10px] font-extrabold uppercase tracking-widest">
            <Trophy className="w-3.5 h-3.5 text-[#C9A227]" />
            <span>Official PATAS 2026</span>
          </div>
          <h2 id={titleId} className="text-lg sm:text-xl font-bold text-white font-sans tracking-tight">
            Cari Race Result &amp; Piagam
          </h2>
          <p className="text-xs text-slate-400 font-sans leading-relaxed">
            Masukkan Nomor BIB atau Nama Lengkap Anda untuk melihat catatan waktu &amp; mengunduh piagam.
          </p>
        </div>

        <button
          type="button"
          onClick={handleClose}
          aria-label="Tutup dialog pencarian"
          className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Form Input Pencarian */}
      <div className="p-5 sm:p-6 space-y-4">
        <form onSubmit={handleSubmit} className="relative">
          <Search className="w-4 h-4 text-[#C9A227] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ketik No. BIB (cth: M-00122) atau Nama Peserta..."
            aria-label="Cari berdasarkan Nomor BIB atau Nama Peserta"
            className="w-full pl-11 pr-10 py-3.5 bg-black/50 border border-white/15 focus:border-[#C9A227] focus:ring-1 focus:ring-[#C9A227] rounded-2xl text-sm text-white placeholder-slate-500 outline-none transition-all font-sans"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Hapus kata kunci"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs p-1 cursor-pointer"
            >
              ✕
            </button>
          )}
        </form>

        {/* Area Hasil Pencarian */}
        <div className="max-h-[52vh] overflow-y-auto space-y-2.5 pr-1">
          {/* State 1: Belum mengetik */}
          {!query.trim() && (
            <div className="py-8 px-4 text-center rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
              <Award className="w-8 h-8 text-[#C9A227]/80 mx-auto" />
              <p className="text-xs sm:text-sm font-semibold text-slate-200">
                Ketik Nomor BIB atau Nama Anda
              </p>
              <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                Contoh pencarian: <span className="font-mono text-[#ffd56b]">M-00122</span>,{' '}
                <span className="font-mono text-[#ffd56b]">F-88889</span>, atau nama peserta seperti{' '}
                <span className="text-white font-semibold">Kurniawan</span>.
              </p>
            </div>
          )}

          {/* State 2: Sedang memuat */}
          {query.trim() && loading && (
            <div className="py-10 text-center text-slate-300 space-y-2.5">
              <RefreshCw className="w-6 h-6 text-[#C9A227] animate-spin mx-auto" />
              <p className="text-xs font-semibold">Mencari hasil lomba &ldquo;{query.trim()}&rdquo;...</p>
            </div>
          )}

          {/* State 3: Error */}
          {!loading && errorMsg && (
            <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* State 4: Tidak ada hasil */}
          {!loading && !errorMsg && query.trim() && hasSearched && results.length === 0 && (
            <div className="py-8 px-4 text-center rounded-2xl bg-white/[0.02] border border-white/10 space-y-2">
              <AlertCircle className="w-7 h-7 text-amber-400 mx-auto" />
              <p className="text-sm font-bold text-white">Peserta Tidak Ditemukan</p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Tidak ada peserta dengan BIB atau nama &ldquo;{query.trim()}&rdquo; di data hasil PATAS 2026.
              </p>
            </div>
          )}

          {/* State 5: Daftar Hasil */}
          {!loading && !errorMsg && results.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                <span>
                  Ditemukan <strong className="text-white font-mono">{totalMatches}</strong> peserta
                  {totalMatches > results.length ? ` (menampilkan ${results.length} teratas)` : ''}
                </span>
                <span>Klik peserta untuk buka Piagam</span>
              </div>

              {results.map((item) => (
                <Link
                  key={`${item.id}-${item.no_bib}`}
                  href={`/trailrun/patas-2026/result?no_bib=${encodeURIComponent(item.no_bib)}`}
                  onClick={handleClose}
                  className="block p-3.5 sm:p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 hover:border-[#C9A227]/60 transition-all group"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-[#C9A227]/20 border border-[#C9A227]/40 font-mono font-bold text-[#ffd56b] text-xs">
                          {item.no_bib}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                            item.kategori === '12K'
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          }`}
                        >
                          {item.kategori}
                        </span>
                        {item.is_finisher ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            <span>{item.time}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-400">
                            <Clock className="w-3 h-3" />
                            <span>{item.status}</span>
                          </span>
                        )}
                      </div>

                      <div className="text-sm font-bold text-white truncate group-hover:text-[#ffd56b] transition-colors">
                        {item.nama}
                      </div>

                      {item.is_finisher && item.rank && (
                        <div className="text-[11px] text-slate-400 font-mono">
                          Rank <strong className="text-slate-200">#{item.rank}</strong>
                          {item.gender_rank ? (
                            <>
                              {' '}&bull; Gender Rank{' '}
                              <strong className="text-slate-200">#{item.gender_rank}</strong>
                            </>
                          ) : null}
                        </div>
                      )}
                    </div>

                    <div className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#C9A227]/15 group-hover:bg-[#C9A227] text-[#ffd56b] group-hover:text-[#0d1c32] text-[11px] font-bold transition-all">
                      <span className="hidden sm:inline">Piagam</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
