import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';
import {
  LATBER_BULK_MIN_PARTICIPANTS,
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
    const { slug, pic_name, pic_whatsapp, community_name, participants } = body;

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

    const cleanPicName = String(pic_name || '').trim();
    const cleanCommunity = String(community_name || '').trim();
    const cleanPicWa = normalizeWhatsapp(String(pic_whatsapp || ''));

    if (cleanPicName.length < 2) {
      return NextResponse.json({ success: false, message: 'Nama PIC wajib diisi.' }, { status: 400 });
    }
    if (cleanCommunity.length < 2) {
      return NextResponse.json({ success: false, message: 'Nama komunitas / rombongan wajib diisi.' }, { status: 400 });
    }
    if (!isValidWhatsapp(String(pic_whatsapp || ''))) {
      return NextResponse.json({ success: false, message: 'Nomor WhatsApp PIC tidak valid.' }, { status: 400 });
    }

    if (!Array.isArray(participants) || participants.length < LATBER_BULK_MIN_PARTICIPANTS) {
      return NextResponse.json(
        {
          success: false,
          message: `Pendaftaran komunitas/bulk minimal ${LATBER_BULK_MIN_PARTICIPANTS} peserta valid.`,
        },
        { status: 400 }
      );
    }

    // Validasi ulang & hitung harga tiap baris di server (anti-manipulasi client)
    const validatedRows: any[] = [];
    let neededLatber = 0;
    let neededJersey = 0;
    let itemsSubtotal = 0;

    for (let i = 0; i < participants.length; i += 1) {
      const p = participants[i] || {};
      const rowNum = i + 1;
      const cleanName = String(p.nama_lengkap || '').trim();
      const cleanGender =
        p.jenis_kelamin === 'Perempuan'
          ? 'Perempuan'
          : p.jenis_kelamin === 'Laki-laki'
          ? 'Laki-laki'
          : '';
      const cleanAlamat = String(p.alamat || '').trim();
      const cleanWaRaw = String(p.no_whatsapp || '');
      const cleanWa = normalizeWhatsapp(cleanWaRaw);
      const cleanRegType = String(p.registrasi_type || '').trim() as LatberRegistrationType;

      if (cleanName.length < 2) {
        return NextResponse.json({ success: false, message: `Baris #${rowNum}: Nama lengkap wajib diisi.` }, { status: 400 });
      }
      if (!cleanGender) {
        return NextResponse.json({ success: false, message: `Baris #${rowNum} (${cleanName}): Jenis kelamin tidak valid.` }, { status: 400 });
      }
      if (cleanAlamat.length < 5) {
        return NextResponse.json({ success: false, message: `Baris #${rowNum} (${cleanName}): Alamat wajib diisi.` }, { status: 400 });
      }
      if (!isValidWhatsapp(cleanWaRaw)) {
        return NextResponse.json({ success: false, message: `Baris #${rowNum} (${cleanName}): No. WhatsApp tidak valid.` }, { status: 400 });
      }
      if (!['latber', 'jersey_only', 'latber_jersey'].includes(cleanRegType)) {
        return NextResponse.json({ success: false, message: `Baris #${rowNum} (${cleanName}): Paket registrasi tidak valid.` }, { status: 400 });
      }

      const applyBulkDiscount = event.payment_mode !== 'free';
      const calc = calculateLatberItemPrice(rules, {
        registrasi_type: cleanRegType,
        ukuran_jersey: cleanRegType === 'latber' ? null : p.ukuran_jersey,
        custom_jersey_size: cleanRegType === 'latber' ? null : p.custom_jersey_size,
        jersey_type: cleanRegType === 'latber' ? null : p.jersey_type,
        jersey_variant: cleanRegType === 'latber' ? null : p.jersey_variant,
        registration_mode: applyBulkDiscount ? 'bulk' : 'individu',
      });

      if (calc.errors.length > 0) {
        return NextResponse.json(
          { success: false, message: `Baris #${rowNum} (${cleanName}): ${calc.errors.join(' ')}` },
          { status: 400 }
        );
      }

      if (calc.includes_latber) neededLatber += 1;
      if (calc.includes_jersey) neededJersey += 1;
      itemsSubtotal += calc.total_amount;

      validatedRows.push({
        nama_lengkap: cleanName,
        nama_bib: p.nama_bib ? String(p.nama_bib).trim().slice(0, 50) || null : null,
        jenis_kelamin: cleanGender,
        alamat: cleanAlamat,
        no_whatsapp: cleanWa,
        username_itra: p.username_itra ? String(p.username_itra).trim() || null : null,
        id_itra: p.id_itra ? String(p.id_itra).trim() || null : null,
        username_utmb: p.username_utmb ? String(p.username_utmb).trim() || null : null,
        id_utmb: p.id_utmb ? String(p.id_utmb).trim() || null : null,
        registrasi_type: cleanRegType,
        ukuran_jersey: calc.ukuran_jersey,
        jersey_type: calc.jersey_type,
        jersey_variant: calc.jersey_variant,
        base_amount: calc.base_amount,
        jersey_type_fee: calc.jersey_type_fee,
        jersey_size_fee: calc.jersey_size_fee,
        bulk_discount: calc.bulk_discount,
        total_amount: calc.total_amount,
      });
    }

    // Validasi sisa kuota untuk seluruh rombongan sekaligus
    const quota = await getLatberQuotaSnapshot(event);
    if (quota.remaining_latber !== null && neededLatber > quota.remaining_latber) {
      return NextResponse.json(
        {
          success: false,
          message: `Kuota Latber tersisa ${quota.remaining_latber} slot, sedangkan rombongan membutuhkan ${neededLatber} slot.`,
        },
        { status: 400 }
      );
    }
    if (quota.remaining_jersey !== null && neededJersey > quota.remaining_jersey) {
      return NextResponse.json(
        {
          success: false,
          message: `Kuota PO Jersey tersisa ${quota.remaining_jersey} pcs, sedangkan rombongan membutuhkan ${neededJersey} pcs.`,
        },
        { status: 400 }
      );
    }

    // Mode Bulk: sesuai kesepakatan, biaya admin SELALU Rp 0 tiap rombongan
    const totals = calculateLatberOrderTotals({
      mode: 'bulk',
      eventPaymentMode: event.payment_mode,
      eventAdminFee: 0,
      itemsTotal: itemsSubtotal,
    });

    const provider = totals.isFree
      ? 'free'
      : event.payment_mode === 'ipaymu'
      ? 'ipaymu'
      : 'manual';
    const initialStatus = totals.isFree ? 'free' : 'pending';
    const orderId = generateLatberOrderId('bulk');

    const supabase = getSupabaseServiceClient();

    const { data: paymentRow, error: payErr } = await supabase
      .from('latber_payments')
      .insert({
        latber_event_id: event.id,
        order_id: orderId,
        registration_mode: 'bulk',
        pic_name: cleanPicName,
        pic_whatsapp: cleanPicWa,
        community_name: cleanCommunity,
        participant_count: validatedRows.length,
        provider,
        amount: totals.subtotal,
        admin_fee: 0,
        gateway_fee: 0,
        total_payment: totals.totalPayment,
        status: initialStatus,
        completed_at: totals.isFree ? new Date().toISOString() : null,
      })
      .select('*')
      .single();

    if (payErr || !paymentRow) {
      console.error('[Latber Bulk Register] Error creating payment:', payErr);
      return NextResponse.json(
        { success: false, message: payErr?.message || 'Gagal membuat order rombongan.' },
        { status: 500 }
      );
    }

    const insertPayload = validatedRows.map((row) => ({
      ...row,
      latber_event_id: event.id,
      payment_id: paymentRow.id,
      order_id: orderId,
      payment_status: initialStatus,
    }));

    const { data: insertedRegs, error: regErr } = await supabase
      .from('latber_registrations')
      .insert(insertPayload)
      .select('*');

    if (regErr) {
      await supabase.from('latber_payments').delete().eq('id', paymentRow.id);
      console.error('[Latber Bulk Register] Error inserting participants:', regErr);
      return NextResponse.json(
        { success: false, message: regErr.message || 'Gagal menyimpan data peserta rombongan.' },
        { status: 500 }
      );
    }

    // Event gratis: auto-generate No. BIB langsung untuk seluruh peserta rombongan yang berhak
    let finalRegs = insertedRegs || [];
    if (totals.isFree && event.auto_generate_bib !== false) {
      const { data: bibRows, error: bibErr } = await supabase.rpc('assign_latber_bibs_for_payment', {
        p_event_id: event.id,
        p_payment_id: paymentRow.id,
      });
      if (bibErr) {
        console.warn('[Latber Bulk Register] Warning auto-generate BIB (free):', bibErr.message);
      } else if (Array.isArray(bibRows) && bibRows.length > 0) {
        const bibMap = new Map<string, string>(bibRows.map((b: any) => [b.id, b.no_bib]));
        finalRegs = finalRegs.map((r: any) => ({
          ...r,
          no_bib: bibMap.get(r.id) ?? r.no_bib ?? null,
        }));
      }
    }

    return NextResponse.json({
      success: true,
      message: totals.isFree
        ? `Pendaftaran komunitas (${validatedRows.length} peserta) berhasil disimpan (Gratis).`
        : `Pendaftaran komunitas (${validatedRows.length} peserta) tersimpan. Silakan lanjutkan transfer & unggah bukti.`,
      data: {
        order_id: orderId,
        payment: paymentRow,
        participants: finalRegs,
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
    console.error('[Latber Bulk Register] Unexpected error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Terjadi kesalahan server.' },
      { status: 500 }
    );
  }
}
