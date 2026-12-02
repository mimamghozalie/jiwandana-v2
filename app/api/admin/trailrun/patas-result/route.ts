import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';

export const dynamic = 'force-dynamic';

export interface AdminPatasResultRecord {
  id: number;
  no_bib: string;
  nama: string;
  nama_bib: string | null;
  kategori: string;
  gender: string;
  time: string | null;
  status: string;
  rank: number | null;
  gender_rank: number | null;
  id_itra: string | null;
  tanggal_lahir: string | null;
  kota: string | null;
  nama_komunitas: string | null;
}

/**
 * GET /api/admin/trailrun/patas-result
 * Mengambil seluruh data `patas_time_result` (termasuk `id_itra`) yang digabungkan
 * dengan `tanggal_lahir` dan metadata peserta dari `trailrun_registrations`
 * berdasarkan `no_bib`, terurut default ascending berdasarkan `no_bib`.
 */
export async function GET() {
  try {
    const supabase = getSupabaseServiceClient();

    const [resultRes, regRes] = await Promise.all([
      supabase
        .from('patas_time_result')
        .select('id, no_bib, nama, kategori, time, status, gender, rank, gender_rank, id_itra')
        .order('no_bib', { ascending: true })
        .range(0, 5000),
      supabase
        .from('trailrun_registrations')
        .select('no_bib, nama, nama_bib, tanggal_lahir, kota, nama_komunitas, kategori, jenis_kelamin')
        .not('no_bib', 'is', null)
        .range(0, 5000),
    ]);

    if (resultRes.error) {
      console.error('[API Admin Patas Result] Error fetching patas_time_result:', resultRes.error);
      return NextResponse.json(
        { success: false, message: resultRes.error.message || 'Gagal memuat data PATAS time result.' },
        { status: 500 }
      );
    }

    if (regRes.error) {
      console.error('[API Admin Patas Result] Warning fetching registrations:', regRes.error);
    }

    const regMap = new Map<string, any>();
    (regRes.data || []).forEach((reg) => {
      const cleanBib = (reg.no_bib || '').trim().toUpperCase();
      if (cleanBib && !regMap.has(cleanBib)) {
        regMap.set(cleanBib, reg);
      }
    });

    const records: AdminPatasResultRecord[] = (resultRes.data || [])
      .map((row) => {
        const cleanBib = (row.no_bib || '').trim().toUpperCase();
        const reg = regMap.get(cleanBib);
        const rawCat = (row.kategori || reg?.kategori || '').toUpperCase();
        const normalizedCat = rawCat.includes('12') ? '12K' : rawCat.includes('7') ? '7K' : row.kategori || '-';
        const rawGender = (row.gender || reg?.jenis_kelamin || '').toLowerCase();
        const normalizedGender =
          cleanBib.startsWith('F-') || rawGender.includes('perempuan')
            ? 'Perempuan'
            : 'Laki-laki';

        const cleanItra = row.id_itra && String(row.id_itra).trim() !== '' ? String(row.id_itra).trim() : null;
        const cleanTime = row.time && String(row.time).trim() !== '' ? String(row.time).trim() : null;

        return {
          id: row.id,
          no_bib: cleanBib,
          nama: (reg?.nama || row.nama || '—').trim(),
          nama_bib: reg?.nama_bib ? String(reg.nama_bib).trim() : null,
          kategori: normalizedCat,
          gender: normalizedGender,
          time: cleanTime,
          status: row.status || '-',
          rank: typeof row.rank === 'number' ? row.rank : null,
          gender_rank: typeof row.gender_rank === 'number' ? row.gender_rank : null,
          id_itra: cleanItra,
          tanggal_lahir: reg?.tanggal_lahir ? String(reg.tanggal_lahir).trim() : null,
          kota: reg?.kota ? String(reg.kota).trim() : null,
          nama_komunitas: reg?.nama_komunitas ? String(reg.nama_komunitas).trim() : null,
        };
      })
      .sort((a, b) => a.no_bib.localeCompare(b.no_bib, 'en', { numeric: false }));

    const summary = {
      total: records.length,
      finisher7k: records.filter((r) => r.kategori === '7K' && r.status === 'Finished').length,
      finisher12k: records.filter((r) => r.kategori === '12K' && r.status === 'Finished').length,
      overCot: records.filter((r) => r.status === 'Over COT').length,
      dnf: records.filter((r) => r.status === 'DNF').length,
      withItra: records.filter((r) => Boolean(r.id_itra)).length,
    };

    return NextResponse.json({
      success: true,
      summary,
      data: records,
    });
  } catch (err: any) {
    console.error('[API Admin Patas Result] Unexpected error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Terjadi kesalahan server.' },
      { status: 500 }
    );
  }
}
