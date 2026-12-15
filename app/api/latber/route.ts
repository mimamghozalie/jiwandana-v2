import { NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';
import { getStartingPriceFromRules, type LatberEventRecord, type LatberPricingRule } from '@/lib/latberPricing';
import {
  getLatberQuotaSnapshot,
  isEventRegistrationCurrentlyOpen,
  isMigrationMissingError,
} from '@/lib/latberServer';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = getSupabaseServiceClient();

    const { data: events, error } = await supabase
      .from('latber_events')
      .select('*')
      .eq('is_active', true)
      .order('event_date', { ascending: true, nullsFirst: false });

    if (error) {
      if (isMigrationMissingError(error)) {
        return NextResponse.json(
          {
            success: false,
            needMigration: true,
            message:
              'Tabel Latber belum dibuat. Jalankan file supabase/migrations/create_latber_cms_tables.sql di Supabase SQL Editor.',
            data: [],
          },
          { status: 500 }
        );
      }
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    const eventList = (events || []) as LatberEventRecord[];
    if (eventList.length === 0) {
      return NextResponse.json({ success: true, data: [] });
    }

    const ids = eventList.map((e) => e.id);
    const { data: allRules } = await supabase
      .from('latber_pricing_rules')
      .select('*')
      .in('latber_event_id', ids)
      .order('sort_order', { ascending: true });

    const enriched = await Promise.all(
      eventList.map(async (ev) => {
        const rules = ((allRules || []).filter((r) => r.latber_event_id === ev.id) || []).map(
          (r) => ({ ...r, amount: Number(r.amount) || 0 })
        ) as LatberPricingRule[];
        const quota = await getLatberQuotaSnapshot(ev);
        const openState = isEventRegistrationCurrentlyOpen(ev);
        return {
          ...ev,
          admin_fee: Number(ev.admin_fee) || 0,
          starting_price: getStartingPriceFromRules(rules),
          quota,
          registration_status: openState,
        };
      })
    );

    return NextResponse.json({ success: true, data: enriched });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Gagal memuat daftar Latber.' },
      { status: 500 }
    );
  }
}
