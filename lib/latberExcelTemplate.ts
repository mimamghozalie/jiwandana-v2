import * as XLSX from 'xlsx';
import {
  LatberJerseySize,
  LatberJerseyType,
  LatberPricingRule,
  LatberRegistrationType,
  calculateLatberItemPrice,
  isValidWhatsapp,
  normalizeWhatsapp,
  parseLatberJerseySizeInput,
} from './latberPricing';

export interface LatberBulkParticipantRow {
  rowNumber: number;
  nama_lengkap: string;
  nama_bib: string | null;
  jenis_kelamin: 'Laki-laki' | 'Perempuan' | '';
  alamat: string;
  no_whatsapp: string;
  username_itra: string | null;
  id_itra: string | null;
  username_utmb: string | null;
  id_utmb: string | null;
  registrasi_type: LatberRegistrationType | '';
  ukuran_jersey: LatberJerseySize | null;
  jersey_type: LatberJerseyType | null;
  jersey_variant: string | null;
  base_amount: number;
  jersey_type_fee: number;
  jersey_size_fee: number;
  bulk_discount: number;
  total_amount: number;
  isValid: boolean;
  errors: string[];
}

export function downloadLatberExcelTemplate(eventTitle?: string) {
  const headers = [
    'No',
    'Nama Lengkap *',
    'Nama di BIB (opsional)',
    'Jenis Kelamin (Laki-laki / Perempuan) *',
    'Alamat *',
    'No WhatsApp *',
    'Registrasi (Latber / Jersey Only / Latber + Jersey) *',
    'Ukuran Jersey (XS / S / M / L / XL / XXL-10XL)',
    'Jersey Type (Short Sleeve / Long Sleeve / Singlet)',
    'Varian Jersey (opsional, mis. GREEN / BLUE)',
    'Username iTRA (opsional)',
    'ID iTRA (opsional)',
    'Username UTMB (opsional)',
    'ID UTMB (opsional)',
  ];

  const guideRow = [
    1,
    'Contoh: Budi Santoso',
    'BUDI',
    'Laki-laki',
    'Jl. Contoh No. 1, Mojokerto',
    '081234567890',
    'Latber + Jersey',
    'L',
    'Short Sleeve',
    '',
    '',
    '',
    '',
    '',
  ];

  const guideRowLatberOnly = [
    2,
    'Contoh: Siti Aminah',
    'SITI',
    'Perempuan',
    'Jl. Contoh No. 2, Surabaya',
    '081298765432',
    'Latber',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
  ];

  const ws = XLSX.utils.aoa_to_sheet([headers, guideRow, guideRowLatberOnly]);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 24 },
    { wch: 44 },
    { wch: 34 },
    { wch: 18 },
    { wch: 46 },
    { wch: 44 },
    { wch: 42 },
    { wch: 36 },
    { wch: 24 },
    { wch: 20 },
    { wch: 24 },
    { wch: 20 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Peserta Latber');

  const safeSlug = (eventTitle || 'Latber')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-|-$/g, '');
  XLSX.writeFile(wb, `Template-Komunitas-${safeSlug || 'Latber'}-Jiwandana.xlsx`);
}

function normalizeGender(val: unknown): 'Laki-laki' | 'Perempuan' | '' {
  const s = String(val ?? '').trim().toLowerCase();
  if (!s) return '';
  if (s === 'l' || s === 'm' || s.includes('laki') || s.includes('pria') || s.includes('male')) {
    return 'Laki-laki';
  }
  if (s === 'p' || s === 'f' || s.includes('perempuan') || s.includes('wanita') || s.includes('female')) {
    return 'Perempuan';
  }
  return '';
}

function normalizeRegistrasi(val: unknown): LatberRegistrationType | '' {
  const s = String(val ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  if (!s) return '';
  if (s.includes('latber') && s.includes('jersey')) return 'latber_jersey';
  if (s.includes('jersey')) return 'jersey_only';
  if (s.includes('latber')) return 'latber';
  return '';
}

function normalizeJerseySize(val: unknown): { value: LatberJerseySize | null; error?: string } {
  const raw = String(val ?? '').trim();
  if (!raw) return { value: null };
  const parsed = parseLatberJerseySizeInput(raw);
  if (parsed.error || !parsed.normalizedSize) {
    return { value: null, error: parsed.error };
  }
  return { value: parsed.normalizedSize };
}

function normalizeJerseyType(val: unknown): LatberJerseyType | null {
  const s = String(val ?? '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  if (!s) return null;
  if (s.includes('long') || s.includes('panjang')) return 'long_sleeve';
  if (s.includes('singlet') || s.includes('tanpa lengan')) return 'singlet';
  if (s.includes('short') || s.includes('pendek')) return 'short_sleeve';
  return null;
}

function getColumnValue(row: Record<string, unknown>, matchers: string[]): unknown {
  const keys = Object.keys(row);
  for (const key of keys) {
    const lk = key.toLowerCase();
    if (matchers.some((m) => lk.includes(m))) {
      return row[key];
    }
  }
  return undefined;
}

export async function parseAndValidateLatberExcel(
  file: File,
  rules: LatberPricingRule[],
  options?: { applyBulkDiscount?: boolean }
): Promise<{
  participants: LatberBulkParticipantRow[];
  validCount: number;
  invalidCount: number;
}> {
  const applyBulkDiscount = options?.applyBulkDiscount !== false;
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const participants: LatberBulkParticipantRow[] = [];

  rawRows.forEach((raw, idx) => {
    const namaRaw = String(getColumnValue(raw, ['nama lengkap', 'nama']) ?? '').trim();
    // Skip blank trailing rows or untouched "Contoh:" sample rows
    if (!namaRaw) return;
    if (/^contoh\s*:/i.test(namaRaw)) return;

    const namaBibRaw = String(getColumnValue(raw, ['nama di bib', 'nama bib', 'bib']) ?? '').trim().slice(0, 50) || null;
    const genderRaw = getColumnValue(raw, ['jenis kelamin', 'gender']);
    const alamatRaw = String(getColumnValue(raw, ['alamat']) ?? '').trim();
    const waRaw = String(getColumnValue(raw, ['whatsapp', 'no wa', 'no hp', 'hp', 'telp']) ?? '').trim();
    const regRaw = getColumnValue(raw, ['registrasi', 'paket', 'jenis daftar']);
    const sizeRaw = getColumnValue(raw, ['ukuran jersey', 'ukuran', 'size']);
    const typeRaw = getColumnValue(raw, ['jersey type', 'tipe jersey', 'model jersey']);
    const variantRaw = String(getColumnValue(raw, ['varian jersey', 'warna jersey', 'varian']) ?? '').trim() || null;
    const usernameItraRaw = String(getColumnValue(raw, ['username itra']) ?? '').trim() || null;
    const idItraRaw = String(getColumnValue(raw, ['id itra']) ?? '').trim() || null;
    const usernameUtmbRaw = String(getColumnValue(raw, ['username utmb']) ?? '').trim() || null;
    const idUtmbRaw = String(getColumnValue(raw, ['id utmb']) ?? '').trim() || null;

    const errors: string[] = [];
    const jenis_kelamin = normalizeGender(genderRaw);
    const registrasi_type = normalizeRegistrasi(regRaw);
    const no_whatsapp = normalizeWhatsapp(waRaw);

    if (namaRaw.length < 2) errors.push('Nama lengkap wajib diisi.');
    if (!jenis_kelamin) errors.push('Jenis kelamin harus Laki-laki / Perempuan.');
    if (alamatRaw.length < 5) errors.push('Alamat lengkap minimal 5 karakter.');
    if (!isValidWhatsapp(waRaw)) errors.push('No. WhatsApp tidak valid.');
    if (!registrasi_type) {
      errors.push('Registrasi harus Latber / Jersey Only / Latber + Jersey.');
    }

    let base_amount = 0;
    let jersey_type_fee = 0;
    let jersey_size_fee = 0;
    let bulk_discount = 0;
    let total_amount = 0;
    let ukuran_jersey: LatberJerseySize | null = null;
    let jersey_type: LatberJerseyType | null = null;
    let jersey_variant: string | null = null;

    if (registrasi_type) {
      // Reaktif: bila Latber saja, abaikan kolom jersey pada Excel tanpa error
      const parsedSizeResult =
        registrasi_type === 'latber' ? { value: null as LatberJerseySize | null } : normalizeJerseySize(sizeRaw);
      const rawSize = parsedSizeResult.value;
      const rawType = registrasi_type === 'latber' ? null : normalizeJerseyType(typeRaw);

      if (registrasi_type !== 'latber') {
        if (String(sizeRaw ?? '').trim() && !rawSize && parsedSizeResult.error) {
          errors.push(parsedSizeResult.error);
        }
        if (String(typeRaw ?? '').trim() && !rawType) {
          errors.push(`Jersey type "${String(typeRaw).trim()}" tidak valid (Short Sleeve/Long Sleeve/Singlet).`);
        }
      }

      const calc = calculateLatberItemPrice(rules, {
        registrasi_type,
        ukuran_jersey: rawSize,
        jersey_type: rawType,
        jersey_variant: registrasi_type === 'latber' ? null : variantRaw,
        registration_mode: applyBulkDiscount ? 'bulk' : 'individu',
      });

      base_amount = calc.base_amount;
      jersey_type_fee = calc.jersey_type_fee;
      jersey_size_fee = calc.jersey_size_fee;
      bulk_discount = calc.bulk_discount;
      total_amount = calc.total_amount;
      ukuran_jersey = calc.ukuran_jersey;
      jersey_type = calc.jersey_type;
      jersey_variant = calc.jersey_variant;
      calc.errors.forEach((e) => {
        if (parsedSizeResult.error && e === 'Ukuran jersey wajib dipilih.') return;
        if (!errors.includes(e)) errors.push(e);
      });
    }

    participants.push({
      rowNumber: idx + 2,
      nama_lengkap: namaRaw,
      nama_bib: namaBibRaw,
      jenis_kelamin,
      alamat: alamatRaw,
      no_whatsapp,
      username_itra: usernameItraRaw,
      id_itra: idItraRaw,
      username_utmb: usernameUtmbRaw,
      id_utmb: idUtmbRaw,
      registrasi_type,
      ukuran_jersey,
      jersey_type,
      jersey_variant,
      base_amount,
      jersey_type_fee,
      jersey_size_fee,
      bulk_discount,
      total_amount,
      isValid: errors.length === 0,
      errors,
    });
  });

  const validCount = participants.filter((p) => p.isValid).length;
  return {
    participants,
    validCount,
    invalidCount: participants.length - validCount,
  };
}
