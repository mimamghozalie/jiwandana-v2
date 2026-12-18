import { getSupabaseServiceClient } from './supabaseClient';
import type { LatberEventRecord, LatberPricingRule } from './latberPricing';

export interface LatberQuotaSnapshot {
  used_latber: number;
  used_jersey: number;
  remaining_latber: number | null;
  remaining_jersey: number | null;
  latber_full: boolean;
  jersey_full: boolean;
}

export function isMigrationMissingError(error: any): boolean {
  return error?.code === '42P01' || String(error?.message || '').includes('does not exist');
}

export function isEventRegistrationCurrentlyOpen(event: LatberEventRecord): {
  isOpen: boolean;
  reason?: string;
} {
  if (!event.is_active) return { isOpen: false, reason: 'Event tidak aktif.' };
  if (!event.is_registration_open) return { isOpen: false, reason: 'Pendaftaran sedang ditutup oleh panitia.' };

  const now = Date.now();
  if (event.registration_start) {
    const startMs = new Date(event.registration_start).getTime();
    if (!Number.isNaN(startMs) && now < startMs) {
      return { isOpen: false, reason: 'Pendaftaran belum dibuka.' };
    }
  }
  if (event.registration_end) {
    const endMs = new Date(event.registration_end).getTime();
    if (!Number.isNaN(endMs) && now > endMs) {
      return { isOpen: false, reason: 'Periode pendaftaran telah berakhir.' };
    }
  }
  return { isOpen: true };
}

export async function getLatberQuotaSnapshot(event: LatberEventRecord): Promise<LatberQuotaSnapshot> {
  const supabase = getSupabaseServiceClient();
  const activeStatuses = ['pending', 'waiting_verification', 'paid', 'free'];

  const [latberRes, jerseyRes] = await Promise.all([
    supabase
      .from('latber_registrations')
      .select('id', { count: 'exact', head: true })
      .eq('latber_event_id', event.id)
      .in('registrasi_type', ['latber', 'latber_jersey'])
      .in('payment_status', activeStatuses),
    supabase
      .from('latber_registrations')
      .select('id', { count: 'exact', head: true })
      .eq('latber_event_id', event.id)
      .in('registrasi_type', ['jersey_only', 'latber_jersey'])
      .in('payment_status', activeStatuses),
  ]);

  const usedLatber = latberRes.count || 0;
  const usedJersey = jerseyRes.count || 0;

  const remainingLatber =
    event.quota_latber === null || event.quota_latber === undefined
      ? null
      : Math.max(0, Number(event.quota_latber) - usedLatber);
  const remainingJersey =
    event.quota_jersey === null || event.quota_jersey === undefined
      ? null
      : Math.max(0, Number(event.quota_jersey) - usedJersey);

  return {
    used_latber: usedLatber,
    used_jersey: usedJersey,
    remaining_latber: remainingLatber,
    remaining_jersey: remainingJersey,
    latber_full: remainingLatber !== null && remainingLatber <= 0,
    jersey_full: remainingJersey !== null && remainingJersey <= 0,
  };
}

export async function fetchLatberEventBySlug(slug: string): Promise<{
  event: LatberEventRecord | null;
  rules: LatberPricingRule[];
  error?: any;
}> {
  const supabase = getSupabaseServiceClient();
  const { data: event, error } = await supabase
    .from('latber_events')
    .select('*')
    .eq('slug', slug.trim().toLowerCase())
    .eq('is_active', true)
    .maybeSingle();

  if (error) return { event: null, rules: [], error };
  if (!event) return { event: null, rules: [] };

  const { data: rules, error: rulesErr } = await supabase
    .from('latber_pricing_rules')
    .select('*')
    .eq('latber_event_id', event.id)
    .order('sort_order', { ascending: true });

  if (rulesErr) return { event: event as LatberEventRecord, rules: [], error: rulesErr };

  return {
    event: {
      ...event,
      admin_fee: Number(event.admin_fee) || 0,
    } as LatberEventRecord,
    rules: (rules || []).map((r) => ({
      ...r,
      amount: Number(r.amount) || 0,
      bulk_discount: Number(r.bulk_discount) || 0,
    })) as LatberPricingRule[],
  };
}
