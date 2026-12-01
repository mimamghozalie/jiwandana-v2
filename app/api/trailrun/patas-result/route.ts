import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';

export const dynamic = 'force-dynamic';

function parseTimeToMs(timeStr: string): number {
  const clean = timeStr.trim();
  const [hms, frac = '0'] = clean.split('.');
  const parts = hms.split(':').map(Number);
  if (parts.length === 3) {
    const [h, m, s] = parts;
    return (h * 3600 + m * 60 + s) * 1000 + Number(frac.padEnd(3, '0').slice(0, 3));
  }
  if (parts.length === 2) {
    const [m, s] = parts;
    return (m * 60 + s) * 1000 + Number(frac.padEnd(3, '0').slice(0, 3));
  }
  return Number.MAX_SAFE_INTEGER;
}

/**
 * GET /api/trailrun/patas-result?no_bib=M-00122
 * Mengambil hasil lomba PATAS 2026 peserta dari tabel `patas_time_result`
 * lengkap dengan total finisher kategori/gender serta nama_bib dari `trailrun_registrations`.
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const rawBib =
      searchParams.get('no_bib') ||
      searchParams.get('bib') ||
      searchParams.get('q') ||
      '';

    if (!rawBib || !rawBib.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: 'Parameter nomor BIB wajib diisi. Contoh: ?no_bib=M-00122',
        },
        { status: 400 }
      );
    }

    const cleanBib = rawBib.trim().toUpperCase();
    const supabase = getSupabaseServiceClient();

    // 1. Ambil seluruh rows dari patas_time_result & data registrasi terkait secara paralel
    const [resultAllRes, regRes] = await Promise.all([
      supabase
        .from('patas_time_result')
        .select('id, no_bib, nama, kategori, time, status, gender, rank, gender_rank'),
      supabase
        .from('trailrun_registrations')
        .select('id, nama, nama_bib, no_bib, kategori, jenis_kelamin')
        .ilike('no_bib', cleanBib)
        .limit(1)
        .maybeSingle(),
    ]);

    if (resultAllRes.error) {
      console.error('[API Patas Result] Error fetching patas_time_result:', resultAllRes.error);
      return NextResponse.json(
        { success: false, message: 'Gagal memuat data hasil lomba.' },
        { status: 500 }
      );
    }

    const allResults = resultAllRes.data || [];
    const targetResult = allResults.find(
      (r) => (r.no_bib || '').trim().toUpperCase() === cleanBib
    );
    const regData = regRes.data || null;

    // Jika tidak ditemukan di patas_time_result maupun di trailrun_registrations
    if (!targetResult && !regData) {
      return NextResponse.json(
        {
          success: false,
          message: `Peserta dengan nomor BIB "${cleanBib}" tidak ditemukan.`,
        },
        { status: 404 }
      );
    }

    // Normalisasi kategori & gender peserta target
    const rawCategory = targetResult?.kategori || regData?.kategori || '12K';
    const normalizedCat = rawCategory.toUpperCase().includes('12') ? '12K' : '7K';
    const isFemale =
      cleanBib.startsWith('F-') ||
      (targetResult?.gender || '').toLowerCase().includes('perempuan') ||
      (regData?.jenis_kelamin || '').toLowerCase().includes('perempuan');
    const normalizedGender = isFemale ? 'Perempuan' : 'Laki-laki';

    // Hitung total finishers pada kategori & gender tersebut (serta fallback ranking bila rank null)
    const categoryFinishers = allResults
      .filter((r) => {
        const cat = (r.kategori || '').toUpperCase().includes('12') ? '12K' : '7K';
        return cat === normalizedCat && r.status === 'Finished' && Boolean(r.time && r.time.trim());
      })
      .map((r) => ({
        ...r,
        no_bib_clean: (r.no_bib || '').trim().toUpperCase(),
        isFemale:
          (r.no_bib || '').trim().toUpperCase().startsWith('F-') ||
          (r.gender || '').toLowerCase().includes('perempuan'),
        timeMs: r.time ? parseTimeToMs(r.time) : Number.MAX_SAFE_INTEGER,
      }))
      .sort((a, b) => a.timeMs - b.timeMs || a.no_bib_clean.localeCompare(b.no_bib_clean));

    const genderFinishers = categoryFinishers.filter((r) => r.isFemale === isFemale);

    const isFinisher =
      Boolean(targetResult) &&
      targetResult?.status === 'Finished' &&
      Boolean(targetResult?.time && targetResult.time.trim());

    let resolvedRank: number | null = null;
    let resolvedGenderRank: number | null = null;

    if (isFinisher && targetResult) {
      if (typeof targetResult.rank === 'number' && targetResult.rank > 0) {
        resolvedRank = targetResult.rank;
      } else {
        const idx = categoryFinishers.findIndex((r) => r.no_bib_clean === cleanBib);
        if (idx !== -1) resolvedRank = idx + 1;
      }

      if (typeof targetResult.gender_rank === 'number' && targetResult.gender_rank > 0) {
        resolvedGenderRank = targetResult.gender_rank;
      } else {
        const gIdx = genderFinishers.findIndex((r) => r.no_bib_clean === cleanBib);
        if (gIdx !== -1) resolvedGenderRank = gIdx + 1;
      }
    }

    const namaLengkap = (regData?.nama || targetResult?.nama || 'Peserta').trim();
    const namaBib = (regData?.nama_bib || namaLengkap).trim();

    return NextResponse.json({
      success: true,
      data: {
        id: targetResult?.id || regData?.id || cleanBib,
        no_bib: cleanBib,
        nama: namaLengkap,
        nama_bib: namaBib,
        kategori: normalizedCat,
        gender: normalizedGender,
        time: targetResult?.time ? targetResult.time.trim() : null,
        status: targetResult ? targetResult.status || 'Tidak Finish' : 'Belum Tercatat (DNS)',
        is_finisher: isFinisher,
        rank: resolvedRank,
        total_category_finishers: categoryFinishers.length,
        gender_rank: resolvedGenderRank,
        total_gender_finishers: genderFinishers.length,
      },
    });
  } catch (err: any) {
    console.error('[API Patas Result] Server error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Terjadi kesalahan saat mengambil hasil lomba.' },
      { status: 500 }
    );
  }
}
