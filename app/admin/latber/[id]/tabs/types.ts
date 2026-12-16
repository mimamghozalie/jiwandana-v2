import { normalizeBannerBgColor } from '@/lib/latberPricing';

export type TabKey = 'info' | 'pricing' | 'registrations' | 'jersey' | 'stats';

export interface LatberJerseySummary {
  total_paid: number;
  sizes?: string[];
  matrix: Record<string, Record<string, number>>;
  rows?: Array<{
    key: string;
    jersey_type: string;
    jersey_variant: string | null;
    counts: Record<string, number>;
  }>;
}

export interface LatberDeleteTarget {
  id: string;
  nama_lengkap: string;
  order_id: string;
  no_bib?: string | null;
  member_count: number;
}

export type ShowToastFn = (type: 'success' | 'error', text: string) => void;

export function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

export function formatDateTimeWib(iso: string | null | undefined): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })} WIB`;
}

export function toColorInputValue(raw: string | null | undefined): string {
  const normalized = normalizeBannerBgColor(raw);
  if (normalized.length === 4) {
    return `#${normalized[1]}${normalized[1]}${normalized[2]}${normalized[2]}${normalized[3]}${normalized[3]}`;
  }
  return normalized;
}

export function statusBadge(status: string): string {
  const map: Record<string, string> = {
    paid: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    free: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    waiting_verification: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    pending: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
    rejected: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    cancelled: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  };
  return map[status] || 'bg-slate-500/15 text-slate-300 border-slate-500/30';
}

export function regTypeBadge(regType: string): string {
  const map: Record<string, string> = {
    latber: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    jersey_only: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    latber_jersey: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  };
  return map[regType] || 'bg-slate-500/15 text-slate-300 border-slate-500/30';
}
