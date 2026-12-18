export type LatberPaymentMode = 'manual_transfer' | 'free' | 'ipaymu';
export type LatberBannerFit = 'contain' | 'cover';
export type LatberRegistrationType = 'latber' | 'jersey_only' | 'latber_jersey';
export type LatberJerseySize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'CUSTOM' | (string & {});
export type LatberJerseyType = 'short_sleeve' | 'long_sleeve' | 'singlet';
export type LatberRuleType = 'registration' | 'jersey_type' | 'jersey_size';
export type LatberPaymentStatus =
  | 'pending'
  | 'waiting_verification'
  | 'paid'
  | 'rejected'
  | 'free'
  | 'expired'
  | 'cancelled';

export interface LatberEventRecord {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  event_date: string | null;
  registration_start: string | null;
  registration_end: string | null;
  location: string | null;
  banner_url: string | null;
  banner_bg_color?: string | null;
  banner_fit?: LatberBannerFit | null;
  detail_bg_url?: string | null;
  sponsor_left_url?: string | null;
  sponsor_right_url?: string | null;
  accent_color?: string | null;
  size_chart_url: string | null;
  size_chart_male_url?: string | null;
  size_chart_female_url?: string | null;
  quota_latber: number | null;
  quota_jersey: number | null;
  admin_fee: number;
  payment_mode: LatberPaymentMode;
  manual_payment_info: string | null;
  manual_qris_url: string | null;
  whatsapp_contact: string | null;
  whatsapp_group_url?: string | null;
  owner_event?: string | null;
  is_active: boolean;
  is_registration_open: boolean;
  auto_generate_bib?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface LatberPricingRule {
  id?: string;
  latber_event_id?: string;
  rule_type: LatberRuleType;
  item_key: string;
  label: string;
  amount: number;
  bulk_discount?: number;
  is_enabled: boolean;
  sort_order: number;
  variants?: LatberJerseyVariant[];
}

export interface LatberJerseyVariant {
  key: string;
  label: string;
  image_url: string;
}

export function normalizeJerseyVariants(raw: unknown): LatberJerseyVariant[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: LatberJerseyVariant[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const label = String(rec.label ?? '').trim().slice(0, 60);
    const imageUrl = String(rec.image_url ?? '').trim();
    if (!label || !imageUrl) continue;
    const baseKey =
      String(rec.key ?? '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') ||
      label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') ||
      `var-${result.length + 1}`;
    let uniqueKey = baseKey;
    let suffix = 2;
    while (seen.has(uniqueKey)) {
      uniqueKey = `${baseKey}-${suffix}`;
      suffix += 1;
    }
    seen.add(uniqueKey);
    result.push({ key: uniqueKey, label, image_url: imageUrl });
  }
  return result;
}

export interface LatberItemPriceBreakdown {
  registrasi_type: LatberRegistrationType;
  ukuran_jersey: LatberJerseySize | null;
  jersey_type: LatberJerseyType | null;
  jersey_variant: string | null;
  base_amount: number;
  jersey_type_fee: number;
  jersey_size_fee: number;
  bulk_discount: number;
  total_amount: number;
  includes_latber: boolean;
  includes_jersey: boolean;
  errors: string[];
}

export const DEFAULT_LATBER_PRICING_RULES: Omit<LatberPricingRule, 'id' | 'latber_event_id'>[] = [
  { rule_type: 'registration', item_key: 'latber', label: 'Latber', amount: 50000, bulk_discount: 10000, is_enabled: true, sort_order: 1 },
  { rule_type: 'registration', item_key: 'jersey_only', label: 'Jersey Only', amount: 150000, bulk_discount: 0, is_enabled: true, sort_order: 2 },
  { rule_type: 'registration', item_key: 'latber_jersey', label: 'Latber + Jersey', amount: 185000, bulk_discount: 5000, is_enabled: true, sort_order: 3 },
  { rule_type: 'jersey_type', item_key: 'short_sleeve', label: 'Short Sleeve', amount: 0, bulk_discount: 0, is_enabled: true, sort_order: 1 },
  { rule_type: 'jersey_type', item_key: 'long_sleeve', label: 'Long Sleeve', amount: 20000, bulk_discount: 0, is_enabled: true, sort_order: 2 },
  { rule_type: 'jersey_type', item_key: 'singlet', label: 'Singlet', amount: 0, bulk_discount: 0, is_enabled: true, sort_order: 3 },
  { rule_type: 'jersey_size', item_key: 'XS', label: 'XS', amount: 0, bulk_discount: 0, is_enabled: true, sort_order: 1 },
  { rule_type: 'jersey_size', item_key: 'S', label: 'S', amount: 0, bulk_discount: 0, is_enabled: true, sort_order: 2 },
  { rule_type: 'jersey_size', item_key: 'M', label: 'M', amount: 0, bulk_discount: 0, is_enabled: true, sort_order: 3 },
  { rule_type: 'jersey_size', item_key: 'L', label: 'L', amount: 0, bulk_discount: 0, is_enabled: true, sort_order: 4 },
  { rule_type: 'jersey_size', item_key: 'XL', label: 'XL', amount: 0, bulk_discount: 0, is_enabled: true, sort_order: 5 },
  { rule_type: 'jersey_size', item_key: 'CUSTOM', label: 'Custom (XXL-10XL)', amount: 5000, bulk_discount: 0, is_enabled: true, sort_order: 6 },
];

export const LATBER_STANDARD_SIZES = ['XS', 'S', 'M', 'L', 'XL'] as const;
export const LATBER_MAX_XL_SIZE = 10;
export const DEFAULT_LATBER_EXTRA_XL_FEE = 5000;

export interface ParsedLatberJerseySize {
  normalizedSize: LatberJerseySize | null;
  extraXlSteps: number;
  isCustom: boolean;
  xlCount: number | null;
  error?: string;
}

/**
 * Mem-parse & memvalidasi ukuran jersey Latber (khusus format XL untuk ukuran custom, s/d 10XL).
 * - Standar: XS, S, M, L, XL (0 extra).
 * - Custom: XXL / 2XL (1 extra -> XXL), 3XL..10XL atau XXXL..XXXXXXXXXXL dinormalisasi ringkas ke '3XL'..'10XL'.
 * - Menolak teks non-XL (mis. 'LD 125cm', 'UNISEX XXL') dan ukuran > 10XL.
 */
export function parseLatberJerseySizeInput(
  rawSize: string | null | undefined,
  customText?: string | null | undefined
): ParsedLatberJerseySize {
  const baseUpper = String(rawSize ?? '').trim().toUpperCase().replace(/\s+/g, '');
  if (!baseUpper) {
    return {
      normalizedSize: null,
      extraXlSteps: 0,
      isCustom: false,
      xlCount: null,
      error: 'Ukuran jersey wajib dipilih.',
    };
  }

  if (['XS', 'S', 'M', 'L', 'XL'].includes(baseUpper)) {
    return {
      normalizedSize: baseUpper,
      extraXlSteps: 0,
      isCustom: false,
      xlCount: baseUpper === 'XL' ? 1 : null,
    };
  }

  if (baseUpper === 'XXL' || baseUpper === '2XL') {
    return {
      normalizedSize: 'XXL',
      extraXlSteps: 1,
      isCustom: true,
      xlCount: 2,
    };
  }

  const isCustomToken = baseUpper === 'CUSTOM' || baseUpper.startsWith('CUSTOM:');
  const targetRaw = isCustomToken
    ? String(customText ?? (baseUpper.startsWith('CUSTOM:') ? baseUpper.slice(7) : '')).trim()
    : String(rawSize ?? '').trim();

  if (!targetRaw) {
    return {
      normalizedSize: null,
      extraXlSteps: 0,
      isCustom: true,
      xlCount: null,
      error: `Masukkan ukuran custom format XL (contoh: XXL, 3XL, 4XL s/d ${LATBER_MAX_XL_SIZE}XL).`,
    };
  }

  const targetUpper = targetRaw.toUpperCase();
  const matchNXL = targetUpper.match(/^(\d+)\s*XL$/);
  const matchXPlusL = targetUpper.match(/^(X+)L$/);

  let xlCount: number | null = null;
  if (matchNXL) {
    xlCount = parseInt(matchNXL[1], 10);
  } else if (matchXPlusL) {
    xlCount = matchXPlusL[1].length;
  }

  if (xlCount === null || Number.isNaN(xlCount) || xlCount < 1) {
    return {
      normalizedSize: null,
      extraXlSteps: 0,
      isCustom: true,
      xlCount: null,
      error: `Format ukuran "${targetRaw}" tidak valid. Gunakan format XL saja (contoh: XXL, 3XL, 4XL s/d ${LATBER_MAX_XL_SIZE}XL atau XXXL).`,
    };
  }

  if (xlCount > LATBER_MAX_XL_SIZE) {
    return {
      normalizedSize: null,
      extraXlSteps: 0,
      isCustom: true,
      xlCount,
      error: `Ukuran maksimal custom adalah ${LATBER_MAX_XL_SIZE}XL (diterima: ${xlCount}XL).`,
    };
  }

  if (xlCount === 1) {
    return { normalizedSize: 'XL', extraXlSteps: 0, isCustom: false, xlCount: 1 };
  }

  if (xlCount === 2) {
    return { normalizedSize: 'XXL', extraXlSteps: 1, isCustom: true, xlCount: 2 };
  }

  return {
    normalizedSize: `${xlCount}XL`,
    extraXlSteps: xlCount - 1,
    isCustom: true,
    xlCount,
  };
}

export function getLatberCustomExtraXlUnitFee(rules: LatberPricingRule[]): number {
  const customRule = rules.find((r) => r.rule_type === 'jersey_size' && r.item_key === 'CUSTOM');
  if (customRule) {
    return Math.max(0, Number(customRule.amount) || 0);
  }
  return DEFAULT_LATBER_EXTRA_XL_FEE;
}

export function sortLatberJerseySizes(sizes: string[]): string[] {
  const stdOrder: Record<string, number> = { XS: 1, S: 2, M: 3, L: 4, XL: 5, XXL: 6 };
  const rank = (s: string): [number, number, string] => {
    const u = s.toUpperCase();
    if (stdOrder[u] !== undefined) return [0, stdOrder[u], u];
    const m = u.match(/^(\d+)XL$/);
    if (m) return [1, parseInt(m[1], 10), u];
    return [2, 999, u];
  };
  return Array.from(new Set(sizes.filter(Boolean))).sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    if (ra[0] !== rb[0]) return ra[0] - rb[0];
    if (ra[1] !== rb[1]) return ra[1] - rb[1];
    return ra[2].localeCompare(rb[2]);
  });
}

export const DEFAULT_LATBER_BANNER_BG = '#000000';
export const LATBER_BANNER_BG_PRESETS = [
  { label: 'Hitam', hex: '#000000' },
  { label: 'Navy', hex: '#0d1c32' },
  { label: 'Slate', hex: '#0f172a' },
  { label: 'Hijau Hutan', hex: '#064e3b' },
  { label: 'Putih', hex: '#ffffff' },
] as const;

export function normalizeBannerBgColor(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test(s)) return s.toLowerCase();
  return DEFAULT_LATBER_BANNER_BG;
}

export function normalizeBannerFit(raw: unknown): LatberBannerFit {
  return raw === 'cover' ? 'cover' : 'contain';
}

export const DEFAULT_LATBER_ACCENT_COLOR = '#39ff14';
export const LATBER_ACCENT_COLOR_PRESETS = [
  { label: 'Hijau Neon', hex: '#39ff14' },
  { label: 'Navy', hex: '#0d1c32' },
  { label: 'Emas', hex: '#c9a227' },
  { label: 'Biru Elektrik', hex: '#0ea5e9' },
  { label: 'Merah Trail', hex: '#ef4444' },
] as const;

export function normalizeAccentColor(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test(s)) return s.toLowerCase();
  return DEFAULT_LATBER_ACCENT_COLOR;
}

export function expandHexColor(raw: string | null | undefined, fallback = DEFAULT_LATBER_ACCENT_COLOR): string {
  const s = String(raw ?? '').trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  }
  return fallback;
}

/**
 * Menghitung warna teks kontras otomatis di atas accent_color (WCAG relative luminance).
 * Warna terang (mis. hijau neon #39ff14) -> teks gelap (#0b1220).
 * Warna gelap (mis. navy #0d1c32) -> teks emas/terang (#ffd56b).
 */
export function getAccentContrastColors(rawAccent: unknown): {
  bg: string;
  text: string;
  subText: string;
  glowShadow: string;
  textShadow: string;
  isLight: boolean;
} {
  const bg = expandHexColor(normalizeAccentColor(rawAccent), DEFAULT_LATBER_ACCENT_COLOR);
  const r = parseInt(bg.slice(1, 3), 16);
  const g = parseInt(bg.slice(3, 5), 16);
  const b = parseInt(bg.slice(5, 7), 16);
  const toLin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const luminance = 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
  const isLight = luminance > 0.35;
  return {
    bg,
    text: '#ffffff',
    subText: 'rgba(255, 255, 255, 0.92)',
    glowShadow: `0 0 12px rgba(${r}, ${g}, ${b}, 0.8), 0 0 28px rgba(${r}, ${g}, ${b}, 0.48), inset 0 0 10px rgba(255, 255, 255, 0.25)`,
    textShadow: '0 1px 3px rgba(0, 0, 0, 0.45)',
    isLight,
  };
}

export const LATBER_BULK_MIN_PARTICIPANTS = 5;

export function registrasiIncludesJersey(type: LatberRegistrationType): boolean {
  return type === 'jersey_only' || type === 'latber_jersey';
}

export function registrasiIncludesLatber(type: LatberRegistrationType): boolean {
  return type === 'latber' || type === 'latber_jersey';
}

export function getLatberRuleLabel(
  rules: LatberPricingRule[],
  ruleType: LatberRuleType,
  key: string | null | undefined
): string {
  if (!key) return '-';
  const match = rules.find((r) => r.rule_type === ruleType && r.item_key === key);
  return match?.label || key;
}

export function formatRupiah(amount: number): string {
  const num = Number(amount) || 0;
  const prefix = num < 0 ? '-Rp ' : 'Rp ';
  return `${prefix}${Math.abs(Math.round(num)).toLocaleString('id-ID')}`;
}

export function formatFeeBadge(amount: number): string {
  const num = Number(amount) || 0;
  if (num === 0) return '+Rp 0';
  if (num > 0) return `+Rp ${Math.round(num).toLocaleString('id-ID')}`;
  return `-Rp ${Math.abs(Math.round(num)).toLocaleString('id-ID')}`;
}

export function normalizeWhatsapp(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function isValidWhatsapp(raw: string): boolean {
  const normalized = normalizeWhatsapp(raw);
  return /^62\d{8,13}$/.test(normalized);
}

export function slugifyLatberTitle(title: string): string {
  return (title || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function generateLatberOrderId(mode: 'individu' | 'bulk'): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 4; i += 1) {
    rand += chars[Math.floor(Math.random() * chars.length)];
  }
  const prefix = mode === 'bulk' ? 'LB-BULK' : 'LB';
  return `${prefix}-${y}${m}${d}-${rand}`;
}

/**
 * Menghitung komponen biaya 1 peserta secara deterministik & reaktif.
 * - Jika registrasi_type = 'latber', atribut jersey dipaksa NULL dan fee jersey = 0.
 * - Jika jersey_only / latber_jersey, ukuran & tipe jersey wajib valid & aktif.
 */
export function calculateLatberItemPrice(
  rules: LatberPricingRule[],
  input: {
    registrasi_type: LatberRegistrationType;
    ukuran_jersey?: LatberJerseySize | string | null;
    custom_jersey_size?: string | null;
    jersey_type?: LatberJerseyType | string | null;
    jersey_variant?: string | null;
    registration_mode?: 'individu' | 'bulk';
  }
): LatberItemPriceBreakdown {
  const errors: string[] = [];
  const regRule = rules.find(
    (r) => r.rule_type === 'registration' && r.item_key === input.registrasi_type
  );

  if (!regRule || !regRule.is_enabled) {
    errors.push(`Paket registrasi "${input.registrasi_type}" tidak tersedia.`);
  }

  const baseAmount = regRule ? Number(regRule.amount) || 0 : 0;
  const rawBulkDiscount =
    input.registration_mode === 'bulk' && regRule
      ? Math.max(0, Number(regRule.bulk_discount) || 0)
      : 0;
  const includesLatber = registrasiIncludesLatber(input.registrasi_type);
  const includesJersey = registrasiIncludesJersey(input.registrasi_type);

  if (!includesJersey) {
    const grossAmount = Math.max(0, baseAmount);
    const bulkDiscount = Math.min(grossAmount, rawBulkDiscount);
    return {
      registrasi_type: input.registrasi_type,
      ukuran_jersey: null,
      jersey_type: null,
      jersey_variant: null,
      base_amount: baseAmount,
      jersey_type_fee: 0,
      jersey_size_fee: 0,
      bulk_discount: bulkDiscount,
      total_amount: Math.max(0, grossAmount - bulkDiscount),
      includes_latber: includesLatber,
      includes_jersey: false,
      errors,
    };
  }

  const cleanType = (input.jersey_type || '').trim().toLowerCase() as LatberJerseyType;
  const typeRule = cleanType
    ? rules.find((r) => r.rule_type === 'jersey_type' && r.item_key === cleanType)
    : undefined;
  if (!cleanType) {
    errors.push('Tipe jersey wajib dipilih.');
  } else if (!typeRule || !typeRule.is_enabled) {
    errors.push(`Tipe jersey "${cleanType}" tidak tersedia.`);
  }

  // Validasi varian jersey (wajib bila tipe jersey memiliki >= 1 varian)
  const availableVariants = typeRule ? normalizeJerseyVariants(typeRule.variants) : [];
  let resolvedVariant: string | null = null;
  if (typeRule && typeRule.is_enabled && availableVariants.length > 0) {
    const rawVar = String(input.jersey_variant ?? '').trim();
    if (!rawVar) {
      errors.push(
        `Varian jersey wajib dipilih untuk ${typeRule.label} (pilihan: ${availableVariants
          .map((v) => v.label)
          .join(', ')}).`
      );
    } else {
      const lowerVar = rawVar.toLowerCase();
      const matched = availableVariants.find(
        (v) => v.key.toLowerCase() === lowerVar || v.label.toLowerCase() === lowerVar
      );
      if (!matched) {
        errors.push(
          `Varian jersey "${rawVar}" tidak valid untuk ${typeRule.label} (pilihan: ${availableVariants
            .map((v) => v.label)
            .join(', ')}).`
        );
      } else {
        resolvedVariant = matched.label;
      }
    }
  }

  const parsedSize = parseLatberJerseySizeInput(input.ukuran_jersey, input.custom_jersey_size);
  let resolvedSize: LatberJerseySize | null = null;
  let jerseySizeFee = 0;

  if (parsedSize.error || !parsedSize.normalizedSize) {
    errors.push(parsedSize.error || 'Ukuran jersey tidak valid.');
  } else if (!parsedSize.isCustom) {
    const sizeRule = rules.find(
      (r) => r.rule_type === 'jersey_size' && r.item_key === parsedSize.normalizedSize
    );
    if (!sizeRule || !sizeRule.is_enabled) {
      errors.push(`Ukuran jersey "${parsedSize.normalizedSize}" tidak tersedia.`);
    } else {
      resolvedSize = sizeRule.item_key as LatberJerseySize;
      jerseySizeFee = Number(sizeRule.amount) || 0;
    }
  } else {
    const customRule = rules.find((r) => r.rule_type === 'jersey_size' && r.item_key === 'CUSTOM');
    if (customRule && !customRule.is_enabled) {
      errors.push(`Ukuran custom "${parsedSize.normalizedSize}" tidak tersedia untuk event ini.`);
    } else {
      const unitFee = customRule ? Math.max(0, Number(customRule.amount) || 0) : DEFAULT_LATBER_EXTRA_XL_FEE;
      resolvedSize = parsedSize.normalizedSize;
      jerseySizeFee = parsedSize.extraXlSteps * unitFee;
    }
  }

  const jerseyTypeFee = typeRule ? Number(typeRule.amount) || 0 : 0;
  const grossAmount = Math.max(0, baseAmount + jerseyTypeFee + jerseySizeFee);
  const bulkDiscount = Math.min(grossAmount, rawBulkDiscount);
  const totalAmount = Math.max(0, grossAmount - bulkDiscount);

  return {
    registrasi_type: input.registrasi_type,
    ukuran_jersey: resolvedSize,
    jersey_type: typeRule ? (typeRule.item_key as LatberJerseyType) : null,
    jersey_variant: resolvedVariant,
    base_amount: baseAmount,
    jersey_type_fee: jerseyTypeFee,
    jersey_size_fee: jerseySizeFee,
    bulk_discount: bulkDiscount,
    total_amount: totalAmount,
    includes_latber: includesLatber,
    includes_jersey: true,
    errors,
  };
}

/**
 * Menghitung ringkasan biaya order (individu vs bulk).
 * Sesuai kesepakatan:
 * - Mode `bulk`: biaya admin SELALU Rp 0 tiap rombongan.
 * - Mode `individu`: memakai `event.admin_fee` jika payment_mode !== 'free' dan subtotal > 0.
 */
export function calculateLatberOrderTotals(params: {
  mode: 'individu' | 'bulk';
  eventPaymentMode: LatberPaymentMode;
  eventAdminFee: number;
  itemsTotal: number;
}): { subtotal: number; adminFee: number; totalPayment: number; isFree: boolean } {
  const subtotal = Math.max(0, Math.round(Number(params.itemsTotal) || 0));
  if (params.eventPaymentMode === 'free' || subtotal === 0) {
    return { subtotal: 0, adminFee: 0, totalPayment: 0, isFree: true };
  }

  const adminFee = params.mode === 'bulk' ? 0 : Math.max(0, Math.round(Number(params.eventAdminFee) || 0));
  const totalPayment = subtotal + adminFee;
  return {
    subtotal,
    adminFee,
    totalPayment,
    isFree: totalPayment === 0,
  };
}

export function getStartingPriceFromRules(rules: LatberPricingRule[]): number {
  const enabledRegs = rules.filter((r) => r.rule_type === 'registration' && r.is_enabled);
  if (enabledRegs.length === 0) return 0;
  return Math.min(...enabledRegs.map((r) => Math.max(0, Number(r.amount) || 0)));
}
