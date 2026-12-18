import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';
import {
  normalizeAccentColor,
  normalizeBannerBgColor,
  normalizeBannerFit,
  normalizeJerseyVariants,
  normalizeWhatsapp,
  slugifyLatberTitle,
} from '@/lib/latberPricing';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = getSupabaseServiceClient();

    const [eventRes, rulesRes] = await Promise.all([
      supabase.from('latber_events').select('*').eq('id', id).maybeSingle(),
      supabase
        .from('latber_pricing_rules')
        .select('*')
        .eq('latber_event_id', id)
        .order('sort_order', { ascending: true }),
    ]);

    if (eventRes.error) {
      return NextResponse.json({ success: false, message: eventRes.error.message }, { status: 500 });
    }
    if (!eventRes.data) {
      return NextResponse.json({ success: false, message: 'Event Latber tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: {
        event: { ...eventRes.data, admin_fee: Number(eventRes.data.admin_fee) || 0 },
        rules: (rulesRes.data || []).map((r) => ({
          ...r,
          amount: Number(r.amount) || 0,
          bulk_discount: Number(r.bulk_discount) || 0,
        })),
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Gagal memuat detail event.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const supabase = getSupabaseServiceClient();

    const updatePayload: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (body.event && typeof body.event === 'object') {
      const e = body.event;
      if (e.title !== undefined) updatePayload.title = String(e.title).trim();
      if (e.slug !== undefined) updatePayload.slug = slugifyLatberTitle(String(e.slug));
      if (e.description !== undefined) updatePayload.description = e.description ? String(e.description).trim() : null;
      if (e.event_date !== undefined) updatePayload.event_date = e.event_date || null;
      if (e.registration_start !== undefined) updatePayload.registration_start = e.registration_start || null;
      if (e.registration_end !== undefined) updatePayload.registration_end = e.registration_end || null;
      if (e.location !== undefined) updatePayload.location = e.location ? String(e.location).trim() : null;
      if (e.banner_url !== undefined) updatePayload.banner_url = e.banner_url ? String(e.banner_url).trim() : null;
      if (e.banner_bg_color !== undefined) updatePayload.banner_bg_color = normalizeBannerBgColor(e.banner_bg_color);
      if (e.banner_fit !== undefined) updatePayload.banner_fit = normalizeBannerFit(e.banner_fit);
      if (e.detail_bg_url !== undefined) updatePayload.detail_bg_url = e.detail_bg_url ? String(e.detail_bg_url).trim() : null;
      if (e.sponsor_left_url !== undefined) updatePayload.sponsor_left_url = e.sponsor_left_url ? String(e.sponsor_left_url).trim() : null;
      if (e.sponsor_right_url !== undefined) updatePayload.sponsor_right_url = e.sponsor_right_url ? String(e.sponsor_right_url).trim() : null;
      if (e.accent_color !== undefined) updatePayload.accent_color = normalizeAccentColor(e.accent_color);
      if (e.size_chart_url !== undefined) updatePayload.size_chart_url = e.size_chart_url ? String(e.size_chart_url).trim() : null;
      if (e.size_chart_male_url !== undefined) updatePayload.size_chart_male_url = e.size_chart_male_url ? String(e.size_chart_male_url).trim() : null;
      if (e.size_chart_female_url !== undefined) updatePayload.size_chart_female_url = e.size_chart_female_url ? String(e.size_chart_female_url).trim() : null;
      if (e.quota_latber !== undefined) {
        updatePayload.quota_latber = e.quota_latber === '' || e.quota_latber === null ? null : Number(e.quota_latber);
      }
      if (e.quota_jersey !== undefined) {
        updatePayload.quota_jersey = e.quota_jersey === '' || e.quota_jersey === null ? null : Number(e.quota_jersey);
      }
      if (e.admin_fee !== undefined) updatePayload.admin_fee = Math.max(0, Number(e.admin_fee) || 0);
      if (e.payment_mode !== undefined && ['manual_transfer', 'free', 'ipaymu'].includes(e.payment_mode)) {
        updatePayload.payment_mode = e.payment_mode;
      }
      if (e.manual_payment_info !== undefined) {
        updatePayload.manual_payment_info = e.manual_payment_info ? String(e.manual_payment_info).trim() : null;
      }
      if (e.manual_qris_url !== undefined) {
        updatePayload.manual_qris_url = e.manual_qris_url ? String(e.manual_qris_url).trim() : null;
      }
      if (e.whatsapp_contact !== undefined) {
        updatePayload.whatsapp_contact = e.whatsapp_contact ? String(e.whatsapp_contact).trim() : null;
      }
      if (e.whatsapp_group_url !== undefined) {
        updatePayload.whatsapp_group_url = e.whatsapp_group_url ? String(e.whatsapp_group_url).trim() : null;
      }
      if (e.owner_event !== undefined) {
        updatePayload.owner_event = e.owner_event ? normalizeWhatsapp(String(e.owner_event)) || null : null;
      }
      if (e.is_active !== undefined) updatePayload.is_active = Boolean(e.is_active);
      if (e.is_registration_open !== undefined) updatePayload.is_registration_open = Boolean(e.is_registration_open);
      if (e.auto_generate_bib !== undefined) updatePayload.auto_generate_bib = Boolean(e.auto_generate_bib);

      const { error: evErr } = await supabase.from('latber_events').update(updatePayload).eq('id', id);
      if (evErr) {
        return NextResponse.json(
          {
            success: false,
            message:
              evErr.code === '23505'
                ? 'Slug sudah dipakai oleh event lain.'
                : evErr.message || 'Gagal memperbarui info event.',
          },
          { status: evErr.code === '23505' ? 409 : 500 }
        );
      }
    }

    if (Array.isArray(body.rules) && body.rules.length > 0) {
      const now = new Date().toISOString();
      const upsertRows = body.rules.map((r: any, idx: number) => ({
        latber_event_id: id,
        rule_type: r.rule_type,
        item_key: r.item_key,
        label: String(r.label || r.item_key).trim(),
        amount: Number(r.amount) || 0,
        bulk_discount: r.rule_type === 'registration' ? Math.max(0, Number(r.bulk_discount) || 0) : 0,
        is_enabled: r.is_enabled !== false,
        sort_order: typeof r.sort_order === 'number' ? r.sort_order : idx + 1,
        variants: r.rule_type === 'jersey_type' ? normalizeJerseyVariants(r.variants) : [],
        updated_at: now,
      }));

      const { error: ruleErr } = await supabase
        .from('latber_pricing_rules')
        .upsert(upsertRows, { onConflict: 'latber_event_id,rule_type,item_key' });

      if (ruleErr) {
        return NextResponse.json(
          { success: false, message: ruleErr.message || 'Gagal menyimpan aturan biaya.' },
          { status: 500 }
        );
      }
    }

    const [freshEvent, freshRules] = await Promise.all([
      supabase.from('latber_events').select('*').eq('id', id).maybeSingle(),
      supabase
        .from('latber_pricing_rules')
        .select('*')
        .eq('latber_event_id', id)
        .order('sort_order', { ascending: true }),
    ]);

    return NextResponse.json({
      success: true,
      message: 'Perubahan berhasil disimpan.',
      data: {
        event: freshEvent.data ? { ...freshEvent.data, admin_fee: Number(freshEvent.data.admin_fee) || 0 } : null,
        rules: (freshRules.data || []).map((r) => ({
          ...r,
          amount: Number(r.amount) || 0,
          bulk_discount: Number(r.bulk_discount) || 0,
        })),
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Gagal memperbarui event.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = getSupabaseServiceClient();

    const { count } = await supabase
      .from('latber_registrations')
      .select('id', { count: 'exact', head: true })
      .eq('latber_event_id', id);

    if ((count || 0) > 0) {
      return NextResponse.json(
        {
          success: false,
          message: `Event tidak dapat dihapus karena sudah memiliki ${count} pendaftar. Nonaktifkan saja (toggle Aktif = Off).`,
        },
        { status: 400 }
      );
    }

    const { error } = await supabase.from('latber_events').delete().eq('id', id);
    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: 'Event Latber berhasil dihapus.' });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Gagal menghapus event.' },
      { status: 500 }
    );
  }
}
