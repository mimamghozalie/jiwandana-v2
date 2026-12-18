import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';
import {
  DEFAULT_LATBER_PRICING_RULES,
  normalizeAccentColor,
  normalizeBannerBgColor,
  normalizeBannerFit,
  normalizeWhatsapp,
  slugifyLatberTitle,
} from '@/lib/latberPricing';
import { isMigrationMissingError } from '@/lib/latberServer';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const supabase = getSupabaseServiceClient();
    const [eventsRes, regsRes, paysRes] = await Promise.all([
      supabase.from('latber_events').select('*').order('created_at', { ascending: false }),
      supabase
        .from('latber_registrations')
        .select('id, latber_event_id, registrasi_type, payment_status'),
      supabase
        .from('latber_payments')
        .select('id, latber_event_id, status, total_payment'),
    ]);

    if (eventsRes.error) {
      if (isMigrationMissingError(eventsRes.error)) {
        return NextResponse.json(
          {
            success: false,
            needMigration: true,
            message:
              'Tabel Latber belum ada di Supabase. Jalankan supabase/migrations/create_latber_cms_tables.sql terlebih dahulu.',
            data: [],
          },
          { status: 500 }
        );
      }
      return NextResponse.json({ success: false, message: eventsRes.error.message }, { status: 500 });
    }

    const events = eventsRes.data || [];
    const regs = regsRes.data || [];
    const pays = paysRes.data || [];

    const enriched = events.map((ev) => {
      const evRegs = regs.filter((r) => r.latber_event_id === ev.id);
      const evPays = pays.filter((p) => p.latber_event_id === ev.id);
      const paidRegs = evRegs.filter((r) => r.payment_status === 'paid' || r.payment_status === 'free');
      const waitingPays = evPays.filter((p) => p.status === 'waiting_verification');
      const paidRevenue = evPays
        .filter((p) => p.status === 'paid')
        .reduce((sum, p) => sum + (Number(p.total_payment) || 0), 0);
      const jerseyCount = paidRegs.filter(
        (r) => r.registrasi_type === 'jersey_only' || r.registrasi_type === 'latber_jersey'
      ).length;

      return {
        ...ev,
        admin_fee: Number(ev.admin_fee) || 0,
        stats: {
          total_registrations: evRegs.length,
          paid_registrations: paidRegs.length,
          waiting_verification_orders: waitingPays.length,
          paid_revenue: paidRevenue,
          jersey_po_paid: jerseyCount,
        },
      };
    });

    return NextResponse.json({ success: true, data: enriched });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Gagal memuat data CMS Latber.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const supabase = getSupabaseServiceClient();

    // Support duplikasi event beserta pricing rules
    if (body.duplicate_from_id) {
      const sourceId = String(body.duplicate_from_id);
      const { data: src, error: srcErr } = await supabase
        .from('latber_events')
        .select('*')
        .eq('id', sourceId)
        .maybeSingle();

      if (srcErr || !src) {
        return NextResponse.json({ success: false, message: 'Event sumber tidak ditemukan.' }, { status: 404 });
      }

      const newTitle = String(body.title || `${src.title} (Copy)`).trim();
      const baseSlug = slugifyLatberTitle(body.slug || `${src.slug}-copy`);
      const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;

      const { data: newEvent, error: insErr } = await supabase
        .from('latber_events')
        .insert({
          slug: uniqueSlug,
          title: newTitle,
          description: src.description,
          event_date: src.event_date,
          registration_start: null,
          registration_end: null,
          location: src.location,
          banner_url: src.banner_url,
          banner_bg_color: normalizeBannerBgColor(src.banner_bg_color),
          banner_fit: normalizeBannerFit(src.banner_fit),
          detail_bg_url: src.detail_bg_url || null,
          sponsor_left_url: src.sponsor_left_url || null,
          sponsor_right_url: src.sponsor_right_url || null,
          accent_color: normalizeAccentColor(src.accent_color),
          size_chart_url: src.size_chart_url,
          size_chart_male_url: src.size_chart_male_url || null,
          size_chart_female_url: src.size_chart_female_url || null,
          quota_latber: src.quota_latber,
          quota_jersey: src.quota_jersey,
          admin_fee: src.admin_fee,
          payment_mode: src.payment_mode,
          manual_payment_info: src.manual_payment_info,
          manual_qris_url: src.manual_qris_url,
          whatsapp_contact: src.whatsapp_contact,
          whatsapp_group_url: src.whatsapp_group_url || null,
          owner_event: src.owner_event || null,
          is_active: false,
          is_registration_open: false,
          auto_generate_bib: src.auto_generate_bib !== false,
        })
        .select('*')
        .single();

      if (insErr || !newEvent) {
        return NextResponse.json({ success: false, message: insErr?.message || 'Gagal duplikasi event.' }, { status: 500 });
      }

      const { data: srcRules } = await supabase
        .from('latber_pricing_rules')
        .select('rule_type, item_key, label, amount, bulk_discount, is_enabled, sort_order, variants')
        .eq('latber_event_id', sourceId);

      const rulesToInsert = (srcRules && srcRules.length > 0 ? srcRules : DEFAULT_LATBER_PRICING_RULES).map(
        (r: any) => ({
          latber_event_id: newEvent.id,
          rule_type: r.rule_type,
          item_key: r.item_key,
          label: r.label,
          amount: Number(r.amount) || 0,
          bulk_discount: r.rule_type === 'registration' ? Math.max(0, Number(r.bulk_discount) || 0) : 0,
          is_enabled: r.is_enabled,
          sort_order: r.sort_order,
          variants: Array.isArray(r.variants) ? r.variants : [],
        })
      );

      await supabase.from('latber_pricing_rules').insert(rulesToInsert);

      return NextResponse.json({
        success: true,
        message: 'Event Latber berhasil diduplikasi.',
        data: newEvent,
      });
    }

    // Pembuatan event baru
    const title = String(body.title || '').trim();
    const rawSlug = String(body.slug || '').trim() || slugifyLatberTitle(title);
    const slug = slugifyLatberTitle(rawSlug);

    if (title.length < 2) {
      return NextResponse.json({ success: false, message: 'Judul event wajib diisi.' }, { status: 400 });
    }
    if (!slug) {
      return NextResponse.json({ success: false, message: 'Slug URL tidak valid.' }, { status: 400 });
    }

    const paymentMode = ['manual_transfer', 'free', 'ipaymu'].includes(body.payment_mode)
      ? body.payment_mode
      : 'manual_transfer';

    const { data: created, error: createErr } = await supabase
      .from('latber_events')
      .insert({
        slug,
        title,
        description: body.description ? String(body.description).trim() : null,
        event_date: body.event_date || null,
        registration_start: body.registration_start || null,
        registration_end: body.registration_end || null,
        location: body.location ? String(body.location).trim() : null,
        banner_url: body.banner_url ? String(body.banner_url).trim() : null,
        banner_bg_color: normalizeBannerBgColor(body.banner_bg_color),
        banner_fit: normalizeBannerFit(body.banner_fit),
        detail_bg_url: body.detail_bg_url ? String(body.detail_bg_url).trim() : null,
        sponsor_left_url: body.sponsor_left_url ? String(body.sponsor_left_url).trim() : null,
        sponsor_right_url: body.sponsor_right_url ? String(body.sponsor_right_url).trim() : null,
        accent_color: normalizeAccentColor(body.accent_color),
        size_chart_url: body.size_chart_url ? String(body.size_chart_url).trim() : null,
        size_chart_male_url: body.size_chart_male_url ? String(body.size_chart_male_url).trim() : null,
        size_chart_female_url: body.size_chart_female_url ? String(body.size_chart_female_url).trim() : null,
        quota_latber: body.quota_latber === '' || body.quota_latber === null || body.quota_latber === undefined ? null : Number(body.quota_latber),
        quota_jersey: body.quota_jersey === '' || body.quota_jersey === null || body.quota_jersey === undefined ? null : Number(body.quota_jersey),
        admin_fee: Number(body.admin_fee) || 0,
        payment_mode: paymentMode,
        manual_payment_info: body.manual_payment_info ? String(body.manual_payment_info).trim() : null,
        manual_qris_url: body.manual_qris_url ? String(body.manual_qris_url).trim() : null,
        whatsapp_contact: body.whatsapp_contact ? String(body.whatsapp_contact).trim() : null,
        whatsapp_group_url: body.whatsapp_group_url ? String(body.whatsapp_group_url).trim() : null,
        owner_event: body.owner_event ? normalizeWhatsapp(String(body.owner_event)) || null : null,
        is_active: body.is_active !== false,
        is_registration_open: body.is_registration_open !== false,
        auto_generate_bib: body.auto_generate_bib !== false,
      })
      .select('*')
      .single();

    if (createErr || !created) {
      return NextResponse.json(
        {
          success: false,
          message:
            createErr?.code === '23505'
              ? `Slug "${slug}" sudah digunakan. Silakan gunakan slug lain.`
              : createErr?.message || 'Gagal membuat event Latber.',
        },
        { status: createErr?.code === '23505' ? 409 : 500 }
      );
    }

    // Auto-seed 12 aturan biaya default
    const defaultRules = DEFAULT_LATBER_PRICING_RULES.map((r) => ({
      ...r,
      latber_event_id: created.id,
    }));
    const { error: ruleErr } = await supabase.from('latber_pricing_rules').insert(defaultRules);
    if (ruleErr) {
      console.error('[Admin Latber POST] Warning seeding rules:', ruleErr);
    }

    return NextResponse.json({
      success: true,
      message: 'Event Latber baru berhasil dibuat lengkap dengan aturan biaya default.',
      data: created,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Gagal membuat event Latber.' },
      { status: 500 }
    );
  }
}
