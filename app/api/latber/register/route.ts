import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';
import {
  type LatberRegistrationType,
  calculateLatberItemPrice,
  calculateLatberOrderTotals,
  generateLatberOrderId,
  isValidWhatsapp,
  normalizeWhatsapp,
} from '@/lib/latberPricing';
import {
  fetchLatberEventBySlug,
  getLatberQuotaSnapshot,
  isEventRegistrationCurrentlyOpen,
} from '@/lib/latberServer';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      slug,
      nama_lengkap,
      nama_bib,
      jenis_kelamin,
      alamat,
      no_whatsapp,
      username_itra,
      id_itra,
      username_utmb,
      id_utmb,
      registrasi_type,
      ukuran_jersey,
      custom_jersey_size,
      jersey_type,
      jersey_variant,
    } = body;

    if (!slug || typeof slug !== 'string') {
      return NextResponse.json({ success: false, message: 'Slug event wajib diisi.' }, { status: 400 });
    }

    const { event, rules, error: evErr } = await fetchLatberEventBySlug(slug);
    if (evErr) {
      return NextResponse.json({ success: false, message: evErr.message }, { status: 500 });
    }
    if (!event) {
      return NextResponse.json({ success: false, message: 'Event Latber tidak ditemukan.' }, { status: 404 });
    }

    const openState = isEventRegistrationCurrentlyOpen(event);
    if (!openState.isOpen) {
      return NextResponse.json({ success: false, message: openState.reason || 'Pendaftaran ditutup.' }, { status: 400 });
    }

    const cleanName = String(nama_lengkap || '').trim();
    const cleanAlamat = String(alamat || '').trim();
    const cleanGender = jenis_kelamin === 'Perempuan' ? 'Perempuan' : jenis_kelamin === 'Laki-laki' ? 'Laki-laki' : '';
    const cleanWa = normalizeWhatsapp(String(no_whatsapp || ''));
    const cleanRegType = String(registrasi_type || '').trim() as LatberRegistrationType;

    if (cleanName.length < 2) {
      return NextResponse.json({ success: false, message: 'Nama lengkap minimal 2 karakter.' }, { status: 400 });
    }
    if (!cleanGender) {
      return NextResponse.json({ success: false, message: 'Jenis kelamin wajib dipilih.' }, { status: 400 });
    }
    if (cleanAlamat.length < 5) {
      return NextResponse.json({ success: false, message: 'Alamat lengkap minimal 5 karakter.' }, { status: 400 });
    }
    if (!isValidWhatsapp(String(no_whatsapp || ''))) {
      return NextResponse.json({ success: false, message: 'Nomor WhatsApp tidak valid.' }, { status: 400 });
    }
    if (!['latber', 'jersey_only', 'latber_jersey'].includes(cleanRegType)) {
      return NextResponse.json({ success: false, message: 'Jenis registrasi tidak valid.' }, { status: 400 });
    }

    // Validasi & sanitasi reaktif server-side: bila 'latber', atribut jersey dipaksa NULL & biaya 0
    const itemCalc = calculateLatberItemPrice(rules, {
      registrasi_type: cleanRegType,
      ukuran_jersey: cleanRegType === 'latber' ? null : ukuran_jersey,
      custom_jersey_size: cleanRegType === 'latber' ? null : custom_jersey_size,
      jersey_type: cleanRegType === 'latber' ? null : jersey_type,
      jersey_variant: cleanRegType === 'latber' ? null : jersey_variant,
    });

    if (itemCalc.errors.length > 0) {
      return NextResponse.json(
        { success: false, message: itemCalc.errors.join(' ') },
        { status: 400 }
      );
    }

    // Cek ketersediaan kuota
    const quota = await getLatberQuotaSnapshot(event);
    if (itemCalc.includes_latber && quota.latber_full) {
      return NextResponse.json(
        { success: false, message: 'Mohon maaf, kuota peserta Latber sudah penuh.' },
        { status: 400 }
      );
    }
    if (itemCalc.includes_jersey && quota.jersey_full) {
      return NextResponse.json(
        { success: false, message: 'Mohon maaf, kuota PO Jersey sudah penuh.' },
        { status: 400 }
      );
    }

    // Hitung total order (individu memakai admin_fee event jika bukan free)
    const totals = calculateLatberOrderTotals({
      mode: 'individu',
      eventPaymentMode: event.payment_mode,
      eventAdminFee: event.admin_fee,
      itemsTotal: itemCalc.total_amount,
    });

    const provider = totals.isFree
      ? 'free'
      : event.payment_mode === 'ipaymu'
      ? 'ipaymu'
      : 'manual';
    const initialStatus = totals.isFree ? 'free' : 'pending';
    const orderId = generateLatberOrderId('individu');

    const supabase = getSupabaseServiceClient();

    // 1. Insert latber_payments
    const { data: paymentRow, error: payErr } = await supabase
      .from('latber_payments')
      .insert({
        latber_event_id: event.id,
        order_id: orderId,
        registration_mode: 'individu',
        participant_count: 1,
        provider,
        amount: totals.subtotal,
        admin_fee: totals.adminFee,
        gateway_fee: 0,
        total_payment: totals.totalPayment,
        status: initialStatus,
        completed_at: totals.isFree ? new Date().toISOString() : null,
      })
      .select('*')
      .single();

    if (payErr || !paymentRow) {
      console.error('[Latber Register] Error creating payment:', payErr);
      return NextResponse.json(
        { success: false, message: payErr?.message || 'Gagal membuat transaksi pendaftaran.' },
        { status: 500 }
      );
    }

    // 2. Insert latber_registrations (snapshot biaya)
    const { data: regRow, error: regErr } = await supabase
      .from('latber_registrations')
      .insert({
        latber_event_id: event.id,
        payment_id: paymentRow.id,
        order_id: orderId,
        nama_lengkap: cleanName,
        nama_bib: nama_bib ? String(nama_bib).trim().slice(0, 50) || null : null,
        jenis_kelamin: cleanGender,
        alamat: cleanAlamat,
        no_whatsapp: cleanWa,
        username_itra: username_itra ? String(username_itra).trim() || null : null,
        id_itra: id_itra ? String(id_itra).trim() || null : null,
        username_utmb: username_utmb ? String(username_utmb).trim() || null : null,
        id_utmb: id_utmb ? String(id_utmb).trim() || null : null,
        registrasi_type: cleanRegType,
        ukuran_jersey: itemCalc.ukuran_jersey,
        jersey_type: itemCalc.jersey_type,
        jersey_variant: itemCalc.jersey_variant,
        base_amount: itemCalc.base_amount,
        jersey_type_fee: itemCalc.jersey_type_fee,
        jersey_size_fee: itemCalc.jersey_size_fee,
        total_amount: itemCalc.total_amount,
        payment_status: initialStatus,
      })
      .select('*')
      .single();

    if (regErr || !regRow) {
      await supabase.from('latber_payments').delete().eq('id', paymentRow.id);
      console.error('[Latber Register] Error creating registration:', regErr);
      return NextResponse.json(
        { success: false, message: regErr?.message || 'Gagal menyimpan data peserta.' },
        { status: 500 }
      );
    }

    // Event gratis: auto-generate No. BIB langsung saat pendaftaran jika opsi aktif
    let finalRegRow = regRow;
    if (totals.isFree && event.auto_generate_bib !== false) {
      const { data: bibRows, error: bibErr } = await supabase.rpc('assign_latber_bibs_for_payment', {
        p_event_id: event.id,
        p_payment_id: paymentRow.id,
      });
      if (bibErr) {
        console.warn('[Latber Register] Warning auto-generate BIB (free):', bibErr.message);
      } else if (Array.isArray(bibRows) && bibRows.length > 0) {
        finalRegRow = { ...regRow, no_bib: bibRows[0].no_bib };
      }
    }

    return NextResponse.json({
      success: true,
      message: totals.isFree
        ? finalRegRow.no_bib
          ? `Pendaftaran gratis berhasil disimpan. No. BIB Anda: ${finalRegRow.no_bib}.`
          : 'Pendaftaran gratis berhasil disimpan.'
        : 'Data pendaftaran tersimpan. Silakan lanjutkan pembayaran dan unggah bukti transfer.',
      data: {
        order_id: orderId,
        payment: paymentRow,
        participants: [finalRegRow],
        event: {
          id: event.id,
          slug: event.slug,
          title: event.title,
          payment_mode: event.payment_mode,
          manual_payment_info: event.manual_payment_info,
          manual_qris_url: event.manual_qris_url,
          whatsapp_contact: event.whatsapp_contact,
        },
        ipaymu_ready: event.payment_mode === 'ipaymu' ? false : undefined,
      },
    });
  } catch (err: any) {
    console.error('[Latber Register] Unexpected error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Terjadi kesalahan server.' },
      { status: 500 }
    );
  }
}
