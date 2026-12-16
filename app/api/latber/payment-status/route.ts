import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const orderId = (searchParams.get('order_id') || '').trim().toUpperCase();

    if (!orderId) {
      return NextResponse.json(
        { success: false, message: 'Parameter order_id wajib diisi.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServiceClient();
    const { data: payment, error } = await supabase
      .from('latber_payments')
      .select('*')
      .eq('order_id', orderId)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }
    if (!payment) {
      return NextResponse.json(
        { success: false, message: `Order ID "${orderId}" tidak ditemukan.` },
        { status: 404 }
      );
    }

    const [eventRes, regRes] = await Promise.all([
      supabase
        .from('latber_events')
        .select('id, slug, title, event_date, location, payment_mode, manual_payment_info, manual_qris_url, whatsapp_contact')
        .eq('id', payment.latber_event_id)
        .maybeSingle(),
      supabase
        .from('latber_registrations')
        .select('id, nama_lengkap, nama_bib, no_bib, jenis_kelamin, username_itra, id_itra, username_utmb, id_utmb, registrasi_type, ukuran_jersey, jersey_type, jersey_variant, base_amount, jersey_type_fee, jersey_size_fee, total_amount, payment_status')
        .eq('payment_id', payment.id)
        .order('created_at', { ascending: true }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        payment,
        event: eventRes.data || null,
        participants: regRes.data || [],
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Gagal memuat status pembayaran.' },
      { status: 500 }
    );
  }
}
