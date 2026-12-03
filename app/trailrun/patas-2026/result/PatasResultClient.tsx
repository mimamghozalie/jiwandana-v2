'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Hash,
  User,
  Award,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Clock,
  Timer,
} from 'lucide-react';
import PiagamCanvasCard from '@/components/trailrun/PiagamCanvasCard';
import { evaluatePatasCot } from '@/lib/patasResultHelper';

interface PatasResultData {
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
  total_category_finishers: number;
  gender_rank: number | null;
  total_gender_finishers: number;
}

export default function PatasResultClient() {
  const searchParams = useSearchParams();
  const bibParam =
    searchParams.get('no_bib') ||
    searchParams.get('bib') ||
    searchParams.get('q') ||
    '';

  const [participant, setParticipant] = useState<PatasResultData | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(bibParam));
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    if (!bibParam || !bibParam.trim()) {
      setLoading(false);
      setErrorMsg('Parameter nomor BIB tidak ditemukan pada URL. Contoh: ?no_bib=M-00122');
      return;
    }

    const fetchResult = async () => {
      setLoading(true);
      setErrorMsg('');
      setParticipant(null);

      try {
        const res = await fetch(
          `/api/trailrun/patas-result?no_bib=${encodeURIComponent(bibParam.trim())}`
        );
        const json = await res.json();

        if (!res.ok || !json.success || !json.data) {
          throw new Error(
            json.message || `Peserta dengan nomor BIB "${bibParam.trim()}" tidak ditemukan.`
          );
        }

        setParticipant(json.data);
      } catch (err: any) {
        setErrorMsg(err.message || 'Gagal memuat hasil lomba dan piagam peserta.');
      } finally {
        setLoading(false);
      }
    };

    fetchResult();
  }, [bibParam]);

  return (
    <div className="min-h-screen bg-[#f8f8f8] text-slate-800 font-sans pt-28 sm:pt-32 pb-20 px-4 sm:px-6 flex flex-col justify-start items-center">
      <div className="w-full max-w-2xl mx-auto">
        {/* 1. LOADING STATE */}
        {loading && (
          <div className="bg-white border border-black/10 rounded-3xl p-10 text-center shadow-lg space-y-4">
            <RefreshCw className="w-8 h-8 text-[#C9A227] animate-spin mx-auto" />
            <div className="text-base font-bold text-slate-900 font-sans">
              Memuat Hasil Lomba &amp; Piagam...
            </div>
            <p className="text-xs text-slate-500 font-mono">Nomor BIB: {bibParam}</p>
          </div>
        )}

        {/* 2. ERROR / NOT FOUND STATE */}
        {!loading && errorMsg && (
          <div className="bg-white border-2 border-rose-200 rounded-3xl p-8 sm:p-10 text-center shadow-lg space-y-4 animate-[fadeIn_0.3s_ease-out]">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 font-sans">
                Data Tidak Ditemukan
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-sm mx-auto">
                {errorMsg}
              </p>
            </div>
            <p className="text-[11px] text-slate-400 font-mono pt-3 border-t border-slate-100">
              Pastikan membuka tautan dengan parameter{' '}
              <code className="text-[#b45309] font-bold">?no_bib=NOMOR_BIB</code>
            </p>
          </div>
        )}

        {/* 3. PARTICIPANT FOUND: CLEAN LIGHT THEME OFFICIAL RESULT & CERTIFICATE */}
        {!loading && participant && (
          <div className="bg-white border-2 border-black/10 rounded-3xl overflow-hidden shadow-xl animate-[fadeIn_0.3s_ease-out]">
            {/* Top Gold Stripe */}
            <div className="h-2.5 bg-gradient-to-r from-[#C9A227] via-[#ffd56b] to-[#C9A227] w-full" />

            {/* Header Badge & Title */}
            <div className="p-6 sm:p-7 border-b border-black/5 text-center space-y-2 bg-[#fcfcfc]">
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[10px] font-extrabold tracking-widest uppercase ${participant.is_finisher
                    ? 'bg-[#C9A227]/15 border-[#C9A227]/30 text-[#b45309]'
                    : 'bg-slate-100 border-slate-300 text-slate-600'
                  }`}
              >
                {participant.is_finisher ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#b45309]" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-slate-500" />
                )}
                <span>OFFICIAL RACE RESULT &bull; {participant.status}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight font-sans">
                Hasil Lomba &amp; Piagam Resmi
              </h1>
              <p className="text-xs text-slate-500">
                Pawitra Trail Run Section (PATAS) 2026
              </p>
            </div>

            {/* Detail Peserta + Piagam Digital */}
            <div className="p-6 sm:p-8 space-y-5 font-sans divide-y divide-black/5">
              {/* Field 1 & 2: Nomor BIB & Kategori */}
              <div className="grid grid-cols-2 gap-3.5 pb-2">
                {/* Nomor BIB */}
                <div className="bg-slate-50 border border-black/10 rounded-2xl p-4 text-center space-y-1">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 flex items-center justify-center gap-1.5">
                    <Hash className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>Nomor BIB</span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black font-mono tracking-wider text-[#b45309]">
                    {participant.no_bib}
                  </div>
                </div>

                {/* Kategori */}
                <div className="bg-slate-50 border border-black/10 rounded-2xl p-4 text-center space-y-1">
                  <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 flex items-center justify-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>Kategori</span>
                  </div>
                  <div className="text-2xl sm:text-3xl font-black font-mono tracking-wider text-slate-900">
                    {participant.kategori || '12K'}
                  </div>
                </div>
              </div>

              {/* Field 3: Nama Lengkap */}
              <div className="pt-4 space-y-1">
                <div className="text-[11px] uppercase font-bold tracking-wider text-slate-500 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#C9A227]" />
                  <span>Nama Lengkap</span>
                </div>
                <div className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                  {participant.nama}
                </div>
              </div>

              {/* Field 4: Time Result & Kategori Batas Waktu COT (5 JAM / 8 JAM) + Selisih Waktu */}
              {(() => {
                const cot = evaluatePatasCot(
                  participant.kategori,
                  participant.time,
                  participant.status
                );
                const isOverCot = cot.state === 'over_cot';
                const isWithinCot = cot.state === 'within_cot';

                return (
                  <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {/* Kolom Kiri: Time Result */}
                    <div className="bg-slate-50 border border-black/10 rounded-2xl p-4 space-y-1">
                      <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 flex items-center gap-1.5">
                        <Timer className="w-3.5 h-3.5 text-[#C9A227]" />
                        <span>Time Result</span>
                      </div>
                      <div className="text-2xl font-black font-mono tabular-nums text-slate-900">
                        {participant.time || '-'}
                      </div>
                      <div className="text-[11px] text-slate-500 font-medium">
                        Status:{' '}
                        <span className="font-bold text-slate-700">
                          {isOverCot && participant.time ? 'COT (Over COT)' : participant.status}
                        </span>
                      </div>
                    </div>

                    {/* Kolom Kanan: Kategori 5 JAM / 8 JAM + Status COT & Selisih */}
                    <div
                      className={`rounded-2xl p-4 border space-y-1.5 ${
                        isOverCot
                          ? 'bg-rose-50/70 border-rose-200'
                          : isWithinCot
                          ? 'bg-emerald-50/70 border-emerald-200'
                          : 'bg-slate-50 border-black/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#C9A227]" />
                          <span>Kategori COT</span>
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-black/10 text-[10px] font-extrabold font-mono text-slate-800">
                          {cot.cotLabel}
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-extrabold tracking-wide ${
                            isOverCot
                              ? 'bg-rose-600 text-white'
                              : isWithinCot
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-600 text-white'
                          }`}
                        >
                          {cot.statusBadge}
                        </span>

                        {cot.diffTime && (
                          <span
                            className={`text-lg sm:text-xl font-black font-mono tabular-nums ${
                              isOverCot
                                ? 'text-rose-700'
                                : isWithinCot
                                ? 'text-emerald-700'
                                : 'text-slate-700'
                            }`}
                          >
                            {cot.diffTime}
                          </span>
                        )}
                      </div>

                      <p
                        className={`text-[11px] font-medium leading-snug ${
                          isOverCot
                            ? 'text-rose-800'
                            : isWithinCot
                            ? 'text-emerald-800'
                            : 'text-slate-600'
                        }`}
                      >
                        {cot.description}
                      </p>
                    </div>
                  </div>
                );
              })()}

              {/* Field 5: Piagam Penghargaan Resmi (Pengganti Ukuran Jersey) */}
              <div className="pt-5">
                <PiagamCanvasCard
                  noBib={participant.no_bib}
                  namaLengkap={participant.nama}
                  kategori={participant.kategori}
                  finishTime={participant.time}
                  rank={participant.rank}
                  totalCategoryFinishers={participant.total_category_finishers}
                  genderRank={participant.gender_rank}
                  totalGenderFinishers={participant.total_gender_finishers}
                  status={participant.status}
                  isFinisher={participant.is_finisher}
                />
              </div>
            </div>

            {/* Card Footer */}
            <div className="bg-slate-50 px-6 py-4 border-t border-black/5 text-center text-xs text-slate-500 font-sans">
              Hasil resmi Pawitra Trail Run Section (PATAS) 2026. Klik tombol Download untuk menyimpan piagam Anda.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
