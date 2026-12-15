export type LatberPaymentMode = 'manual_transfer' | 'free' | 'ipaymu';
export type LatberBannerFit = 'contain' | 'cover';
export type LatberRegistrationType = 'latber' | 'jersey_only' | 'latber_jersey';
export type LatberJerseySize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';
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
  size_chart_url: string | null;
  quota_latber: number | null;
  quota_jersey: number | null;
  admin_fee: number;
  payment_mode: LatberPaymentMode;
  manual_payment_info: string | null;
  manual_qris_url: string | null;
  whatsapp_contact: string | null;
  is_active: boolean;
  is_registration_open: boolean;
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
  is_enabled: boolean;
  sort_order: number;
}

export interface LatberItemPriceBreakdown {
  registrasi_type: LatberRegistrationType;
  ukuran_jersey: LatberJerseySize | null;
  jersey_type: LatberJerseyType | null;
  base_amount: number;
  jersey_type_fee: number;
  jersey_size_fee: number;
  total_amount: number;
  includes_latber: boolean;
  includes_jersey: boolean;
  errors: string[];
}

export const DEFAULT_LATBER_PRICING_RULES: Omit<LatberPricingRule, 'id' | 'latber_event_id'>[] = [
  { rule_type: 'registration', item_key: 'latber', label: 'Latber', amount: 50000, is_enabled: true, sort_order: 1 },
  { rule_type: 'registration', item_key: 'jersey_only', label: 'Jersey Only', amount: 150000, is_enabled: true, sort_order: 2 },
  { rule_type: 'registration', item_key: 'latber_jersey', label: 'Latber + Jersey', amount: 185000, is_enabled: true, sort_order: 3 },
  { rule_type: 'jersey_type', item_key: 'short_sleeve', label: 'Short Sleeve', amount: 0, is_enabled: true, sort_order: 1 },
  { rule_type: 'jersey_type', item_key: 'long_sleeve', label: 'Long Sleeve', amount: 20000, is_enabled: true, sort_order: 2 },
  { rule_type: 'jersey_type', item_key: 'singlet', label: 'Singlet', amount: 0, is_enabled: true, sort_order: 3 },
  { rule_type: 'jersey_size', item_key: 'XS', label: 'XS', amount: 0, is_enabled: true, sort_order: 1 },
  { rule_type: 'jersey_size', item_key: 'S', label: 'S', amount: 0, is_enabled: true, sort_order: 2 },
  { rule_type: 'jersey_size', item_key: 'M', label: 'M', amount: 0, is_enabled: true, sort_order: 3 },
  { rule_type: 'jersey_size', item_key: 'L', label: 'L', amount: 0, is_enabled: true, sort_order: 4 },
  { rule_type: 'jersey_size', item_key: 'XL', label: 'XL', amount: 0, is_enabled: true, sort_order: 5 },
  { rule_type: 'jersey_size', item_key: 'XXL', label: 'XXL', amount: 5000, is_enabled: true, sort_order: 6 },
];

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
    jersey_type?: LatberJerseyType | string | null;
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
  const includesLatber = registrasiIncludesLatber(input.registrasi_type);
  const includesJersey = registrasiIncludesJersey(input.registrasi_type);

  if (!includesJersey) {
    return {
      registrasi_type: input.registrasi_type,
      ukuran_jersey: null,
      jersey_type: null,
      base_amount: baseAmount,
      jersey_type_fee: 0,
      jersey_size_fee: 0,
      total_amount: Math.max(0, baseAmount),
      includes_latber: includesLatber,
      includes_jersey: false,
      errors,
    };
  }

  const cleanType = (input.jersey_type || '').trim().toLowerCase() as LatberJerseyType;
  const cleanSize = (input.ukuran_jersey || '').trim().toUpperCase() as LatberJerseySize;

  const typeRule = cleanType
    ? rules.find((r) => r.rule_type === 'jersey_type' && r.item_key === cleanType)
    : undefined;
  if (!cleanType) {
    errors.push('Tipe jersey wajib dipilih.');
  } else if (!typeRule || !typeRule.is_enabled) {
    errors.push(`Tipe jersey "${cleanType}" tidak tersedia.`);
  }

  const sizeRule = cleanSize
    ? rules.find((r) => r.rule_type === 'jersey_size' && r.item_key === cleanSize)
    : undefined;
  if (!cleanSize) {
    errors.push('Ukuran jersey wajib dipilih.');
  } else if (!sizeRule || !sizeRule.is_enabled) {
    errors.push(`Ukuran jersey "${cleanSize}" tidak tersedia.`);
  }

  const jerseyTypeFee = typeRule ? Number(typeRule.amount) || 0 : 0;
  const jerseySizeFee = sizeRule ? Number(sizeRule.amount) || 0 : 0;
  const totalAmount = Math.max(0, baseAmount + jerseyTypeFee + jerseySizeFee);

  return {
    registrasi_type: input.registrasi_type,
    ukuran_jersey: sizeRule ? (sizeRule.item_key as LatberJerseySize) : null,
    jersey_type: typeRule ? (typeRule.item_key as LatberJerseyType) : null,
    base_amount: baseAmount,
    jersey_type_fee: jerseyTypeFee,
    jersey_size_fee: jerseySizeFee,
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
