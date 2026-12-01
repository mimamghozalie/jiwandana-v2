import fs from 'fs';
import path from 'path';
import { getSupabaseServiceClient } from '../lib/supabaseClient';

interface RawResultRow {
  id: number;
  no_bib: string | null;
  nama: string | null;
  kategori: string | null;
  time: string | null;
  status: string | null;
}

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

function escapeCsv(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

async function main() {
  const supabase = getSupabaseServiceClient();

  const { data, error } = await supabase
    .from('patas_time_result')
    .select('id, no_bib, nama, kategori, time, status')
    .order('id', { ascending: true });

  if (error) {
    throw new Error(`Gagal mengambil data patas_time_result: ${error.message}`);
  }

  const rows = (data || []) as RawResultRow[];

  // Normalisasi dan pisahkan finisher vs non-finisher
  const normalized = rows.map((r) => {
    const cleanBib = (r.no_bib || '').trim().toUpperCase();
    const catUpper = (r.kategori || '').trim().toUpperCase().includes('12') ? '12K' : '7K';
    const gender = cleanBib.startsWith('F-') ? 'Perempuan (F)' : 'Laki-laki (M)';
    const isFinished = r.status === 'Finished' && Boolean(r.time && r.time.trim());
    const timeMs = isFinished && r.time ? parseTimeToMs(r.time) : Number.MAX_SAFE_INTEGER;

    return {
      id: r.id,
      no_bib: cleanBib,
      nama: (r.nama || '').trim(),
      kategori: catUpper,
      gender,
      time: r.time ? r.time.trim() : '',
      status: r.status || '-',
      isFinished,
      timeMs,
      rank: null as number | null,
      gender_rank: null as number | null,
    };
  });

  // Hitung rank & gender_rank per kategori ('7K' dan '12K')
  const categories = ['7K', '12K'] as const;
  for (const cat of categories) {
    const finishers = normalized
      .filter((r) => r.kategori === cat && r.isFinished)
      .sort((a, b) => a.timeMs - b.timeMs || a.no_bib.localeCompare(b.no_bib));

    const genderCounters: Record<string, number> = {
      'Laki-laki (M)': 0,
      'Perempuan (F)': 0,
    };

    finishers.forEach((item, idx) => {
      item.rank = idx + 1;
      genderCounters[item.gender] = (genderCounters[item.gender] || 0) + 1;
      item.gender_rank = genderCounters[item.gender];
    });
  }

  // Urutkan output CSV: kategori (7K lalu 12K), rank tercepat, lalu non-finisher per no_bib
  const sortedForExport = [...normalized].sort((a, b) => {
    if (a.kategori !== b.kategori) return a.kategori === '7K' ? -1 : 1;
    if (a.rank !== null && b.rank !== null) return a.rank - b.rank;
    if (a.rank !== null) return -1;
    if (b.rank !== null) return 1;
    return a.no_bib.localeCompare(b.no_bib);
  });

  const headers = ['no_bib', 'nama', 'kategori', 'gender', 'time', 'status', 'rank', 'gender_rank'];

  const outDir = path.join(process.cwd(), 'export_bib');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const buildCsvContent = (items: typeof sortedForExport) => {
    const lines = [
      headers.join(','),
      ...items.map((r) =>
        [
          escapeCsv(r.no_bib),
          escapeCsv(r.nama),
          escapeCsv(r.kategori),
          escapeCsv(r.gender),
          escapeCsv(r.time || '-'),
          escapeCsv(r.status),
          escapeCsv(r.rank ?? ''),
          escapeCsv(r.gender_rank ?? ''),
        ].join(',')
      ),
    ];
    return '\uFEFF' + lines.join('\n');
  };

  // 1. Export gabungan semua kategori
  const allPath = path.join(outDir, 'patas_time_result_ranks.csv');
  fs.writeFileSync(allPath, buildCsvContent(sortedForExport), 'utf8');

  // 2. Export terpisah per kategori: 7K & 12K
  const rows7k = sortedForExport.filter((r) => r.kategori === '7K');
  const rows12k = sortedForExport.filter((r) => r.kategori === '12K');

  const path7k = path.join(outDir, 'patas_7k_ranks.csv');
  const path12k = path.join(outDir, 'patas_12k_ranks.csv');

  fs.writeFileSync(path7k, buildCsvContent(rows7k), 'utf8');
  fs.writeFileSync(path12k, buildCsvContent(rows12k), 'utf8');

  console.log(`CSV 7K exported: ${path7k} (${rows7k.length} rows, ${rows7k.filter((r) => r.rank !== null).length} finishers)`);
  console.log(`CSV 12K exported: ${path12k} (${rows12k.length} rows, ${rows12k.filter((r) => r.rank !== null).length} finishers)`);
  console.log(`CSV Gabungan: ${allPath} (${sortedForExport.length} rows)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
