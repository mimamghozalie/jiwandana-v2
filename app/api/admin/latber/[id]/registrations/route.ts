import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';
import { ADMIN_COOKIE_NAME, verifySessionHash } from '@/lib/auth';
import { LATBER_STANDARD_SIZES, sortLatberJerseySizes } from '@/lib/latberPricing';

export const dynamic = 'force-dynamic';

async function isAuthorizedAdmin(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return false;
  return verifySessionHash(token);
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = getSupabaseServiceClient();

    const [paymentsRes, regsRes] = await Promise.all([
      supabase
        .from('latber_payments')
        .select('*')
        .eq('latber_event_id', id)
        .order('created_at', { ascending: false }),
      supabase
        .from('latber_registrations')
        .select('*')
        .eq('latber_event_id', id)
        .order('created_at', { ascending: false }),
    ]);

    if (paymentsRes.error || regsRes.error) {
      return NextResponse.json(
        { success: false, message: paymentsRes.error?.message || regsRes.error?.message },
        { status: 500 }
      );
    }

    const payments = (paymentsRes.data || []).map((p) => ({
      ...p,
      amount: Number(p.amount) || 0,
      admin_fee: Number(p.admin_fee) || 0,
      gateway_fee: Number(p.gateway_fee) || 0,
      total_payment: Number(p.total_payment) || 0,
    }));

    const registrations = (regsRes.data || []).map((r) => ({
      ...r,
      base_amount: Number(r.base_amount) || 0,
      jersey_type_fee: Number(r.jersey_type_fee) || 0,
      jersey_size_fee: Number(r.jersey_size_fee) || 0,
      total_amount: Number(r.total_amount) || 0,
    }));

    // Rekap matriks produksi jersey (Tipe [— Varian] x Ukuran) khusus peserta lunas / free
    const jerseyMatrix: Record<string, Record<string, number>> = {
      short_sleeve: { XS: 0, S: 0, M: 0, L: 0, XL: 0 },
      long_sleeve: { XS: 0, S: 0, M: 0, L: 0, XL: 0 },
      singlet: { XS: 0, S: 0, M: 0, L: 0, XL: 0 },
    };
    const rowMap: Record<
      string,
      { key: string; jersey_type: string; jersey_variant: string | null; counts: Record<string, number> }
    > = {};
    const allSizes: string[] = [...LATBER_STANDARD_SIZES];
    let totalJerseyPaid = 0;

    registrations.forEach((r) => {
      if (
        (r.payment_status === 'paid' || r.payment_status === 'free') &&
        (r.registrasi_type === 'jersey_only' || r.registrasi_type === 'latber_jersey') &&
        r.jersey_type &&
        r.ukuran_jersey
      ) {
        if (!jerseyMatrix[r.jersey_type]) {
          jerseyMatrix[r.jersey_type] = { XS: 0, S: 0, M: 0, L: 0, XL: 0 };
        }
        const sizeKey = String(r.ukuran_jersey).trim().toUpperCase();
        allSizes.push(sizeKey);
        jerseyMatrix[r.jersey_type][sizeKey] =
          (jerseyMatrix[r.jersey_type][sizeKey] || 0) + 1;

        const cleanVariant = r.jersey_variant ? String(r.jersey_variant).trim() : null;
        const rowKey = cleanVariant ? `${r.jersey_type}::${cleanVariant.toUpperCase()}` : r.jersey_type;
        if (!rowMap[rowKey]) {
          rowMap[rowKey] = {
            key: rowKey,
            jersey_type: r.jersey_type,
            jersey_variant: cleanVariant,
            counts: { XS: 0, S: 0, M: 0, L: 0, XL: 0 },
          };
        }
        rowMap[rowKey].counts[sizeKey] = (rowMap[rowKey].counts[sizeKey] || 0) + 1;
        totalJerseyPaid += 1;
      }
    });

    const typeOrder: Record<string, number> = { short_sleeve: 1, long_sleeve: 2, singlet: 3 };
    const matrixRows = Object.values(rowMap).sort((a, b) => {
      const oa = typeOrder[a.jersey_type] ?? 99;
      const ob = typeOrder[b.jersey_type] ?? 99;
      if (oa !== ob) return oa - ob;
      return (a.jersey_variant || '').localeCompare(b.jersey_variant || '');
    });

    return NextResponse.json({
      success: true,
      data: {
        payments,
        registrations,
        jersey_summary: {
          total_paid: totalJerseyPaid,
          sizes: sortLatberJerseySizes(allSizes),
          matrix: jerseyMatrix,
          rows: matrixRows,
        },
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Gagal memuat daftar pendaftar.' },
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
    const { payment_id, status, rejection_reason, generate_bib } = body;

    if (!payment_id) {
      return NextResponse.json({ success: false, message: 'payment_id wajib diisi.' }, { status: 400 });
    }
    if (!['paid', 'rejected', 'pending', 'cancelled'].includes(status)) {
      return NextResponse.json({ success: false, message: 'Status tidak valid.' }, { status: 400 });
    }

    const supabase = getSupabaseServiceClient();
    const now = new Date().toISOString();

    const { error: payErr } = await supabase
      .from('latber_payments')
      .update({
        status,
        rejection_reason: status === 'rejected' ? String(rejection_reason || '').trim() || 'Bukti transfer tidak valid.' : null,
        completed_at: status === 'paid' ? now : null,
        updated_at: now,
      })
      .eq('id', payment_id)
      .eq('latber_event_id', id);

    if (payErr) {
      return NextResponse.json({ success: false, message: payErr.message }, { status: 500 });
    }

    const { error: regErr } = await supabase
      .from('latber_registrations')
      .update({
        payment_status: status,
        updated_at: now,
      })
      .eq('payment_id', payment_id)
      .eq('latber_event_id', id);

    if (regErr) {
      return NextResponse.json({ success: false, message: regErr.message }, { status: 500 });
    }

    let assignedBibs: Array<{ id: string; nama_lengkap: string; jenis_kelamin: string; no_bib: string }> = [];
    let bibWarning: string | null = null;

    if (status === 'paid') {
      let shouldGenerateBib = true;
      if (typeof generate_bib === 'boolean') {
        shouldGenerateBib = generate_bib;
      } else {
        const { data: evRow } = await supabase
          .from('latber_events')
          .select('auto_generate_bib')
          .eq('id', id)
          .maybeSingle();
        shouldGenerateBib = evRow?.auto_generate_bib !== false;
      }

      if (shouldGenerateBib) {
        const { data: bibRows, error: bibErr } = await supabase.rpc('assign_latber_bibs_for_payment', {
          p_event_id: id,
          p_payment_id: payment_id,
        });
        if (bibErr) {
          console.error('[Admin Latber PATCH] Error generating BIBs:', bibErr);
          bibWarning =
            bibErr.message ||
            'Gagal generate No. BIB (pastikan migrasi SQL add_auto_bib_to_latber.sql sudah dijalankan).';
        } else if (Array.isArray(bibRows)) {
          assignedBibs = bibRows;
        }
      }
    }

    let message =
      status === 'rejected'
        ? 'Bukti transfer ditolak. Peserta dapat mengunggah ulang.'
        : 'Status pembayaran berhasil diperbarui.';

    if (status === 'paid') {
      if (bibWarning) {
        message = `Pembayaran ditandai lunas, tetapi auto-generate No. BIB gagal: ${bibWarning}`;
      } else if (assignedBibs.length === 1) {
        message = `Pembayaran ditandai lunas & No. BIB ${assignedBibs[0].no_bib} berhasil dibuat.`;
      } else if (assignedBibs.length > 1) {
        const preview = assignedBibs
          .slice(0, 5)
          .map((b) => b.no_bib)
          .join(', ');
        const more = assignedBibs.length > 5 ? `, +${assignedBibs.length - 5} lainnya` : '';
        message = `Pembayaran ditandai lunas & ${assignedBibs.length} No. BIB berhasil dibuat (${preview}${more}).`;
      } else {
        message = 'Pembayaran berhasil ditandai lunas untuk seluruh peserta pada order ini.';
      }
    }

    return NextResponse.json({
      success: true,
      message,
      data: {
        assigned_bibs: assignedBibs,
        bib_warning: bibWarning,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Gagal memperbarui status pembayaran.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await isAuthorizedAdmin(request))) {
      return NextResponse.json(
        { success: false, message: 'Akses ditolak. Silakan login sebagai admin.' },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    let registrationId = (searchParams.get('registration_id') || '').trim();

    if (!registrationId) {
      try {
        const body = await request.json();
        registrationId = String(body?.registration_id || '').trim();
      } catch {
        // ignore empty body
      }
    }

    if (!registrationId) {
      return NextResponse.json(
        { success: false, message: 'registration_id wajib diisi.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServiceClient();

    const { data: target, error: findErr } = await supabase
      .from('latber_registrations')
      .select('id, payment_id, nama_lengkap, no_bib, payment_status')
      .eq('id', registrationId)
      .eq('latber_event_id', id)
      .maybeSingle();

    if (findErr) {
      return NextResponse.json({ success: false, message: findErr.message }, { status: 500 });
    }
    if (!target) {
      return NextResponse.json(
        { success: false, message: 'Data peserta tidak ditemukan.' },
        { status: 404 }
      );
    }

    const { data: parentPay } = await supabase
      .from('latber_payments')
      .select('status')
      .eq('id', target.payment_id)
      .eq('latber_event_id', id)
      .maybeSingle();

    if (target.payment_status === 'paid' || parentPay?.status === 'paid') {
      return NextResponse.json(
        {
          success: false,
          message: 'Peserta berstatus lunas (paid) tidak dapat dihapus.',
        },
        { status: 400 }
      );
    }

    const { error: delErr } = await supabase
      .from('latber_registrations')
      .delete()
      .eq('id', registrationId)
      .eq('latber_event_id', id);

    if (delErr) {
      return NextResponse.json({ success: false, message: delErr.message }, { status: 500 });
    }

    // Sinkronkan parent payment: hapus bila kosong, atau hitung ulang bila masih ada peserta lain
    const { data: remaining, error: remErr } = await supabase
      .from('latber_registrations')
      .select('total_amount')
      .eq('payment_id', target.payment_id)
      .eq('latber_event_id', id);

    if (remErr) {
      console.error('[Admin Latber DELETE] Error checking remaining participants:', remErr);
      return NextResponse.json({
        success: true,
        message: `Peserta "${target.nama_lengkap}" dihapus, namun gagal menyinkronkan total order.`,
      });
    }

    if (!remaining || remaining.length === 0) {
      const { error: delPayErr } = await supabase
        .from('latber_payments')
        .delete()
        .eq('id', target.payment_id)
        .eq('latber_event_id', id);

      if (delPayErr) {
        console.error('[Admin Latber DELETE] Error deleting empty payment:', delPayErr);
      }

      return NextResponse.json({
        success: true,
        message: `Peserta "${target.nama_lengkap}" beserta transaksi terkait berhasil dihapus.`,
        data: { deleted_payment: true, remaining_count: 0 },
      });
    }

    const { data: payRow } = await supabase
      .from('latber_payments')
      .select('admin_fee, gateway_fee')
      .eq('id', target.payment_id)
      .eq('latber_event_id', id)
      .maybeSingle();

    const newAmount = remaining.reduce((sum, r) => sum + (Number(r.total_amount) || 0), 0);
    const newTotal =
      newAmount + (Number(payRow?.admin_fee) || 0) + (Number(payRow?.gateway_fee) || 0);

    const { error: updPayErr } = await supabase
      .from('latber_payments')
      .update({
        participant_count: remaining.length,
        amount: newAmount,
        total_payment: newTotal,
        updated_at: new Date().toISOString(),
      })
      .eq('id', target.payment_id)
      .eq('latber_event_id', id);

    if (updPayErr) {
      console.error('[Admin Latber DELETE] Error recalculating payment:', updPayErr);
    }

    return NextResponse.json({
      success: true,
      message: `Peserta "${target.nama_lengkap}" berhasil dihapus & total order diperbarui (${remaining.length} peserta tersisa).`,
      data: { deleted_payment: false, remaining_count: remaining.length },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Gagal menghapus peserta.' },
      { status: 500 }
    );
  }
}
