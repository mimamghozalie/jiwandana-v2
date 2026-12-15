import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';

export const dynamic = 'force-dynamic';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const orderId = String(formData.get('order_id') || '').trim().toUpperCase();
    const file = formData.get('file');

    if (!orderId) {
      return NextResponse.json({ success: false, message: 'Order ID wajib diisi.' }, { status: 400 });
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, message: 'File bukti transfer wajib diunggah.' }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { success: false, message: 'Format file harus JPG, PNG, WebP, atau PDF.' },
        { status: 400 }
      );
    }
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, message: 'Ukuran file maksimal 5 MB.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServiceClient();

    const { data: payment, error: payErr } = await supabase
      .from('latber_payments')
      .select('id, order_id, latber_event_id, status, provider')
      .eq('order_id', orderId)
      .maybeSingle();

    if (payErr || !payment) {
      return NextResponse.json({ success: false, message: 'Order ID tidak ditemukan.' }, { status: 404 });
    }
    if (payment.status === 'paid' || payment.status === 'free') {
      return NextResponse.json(
        { success: false, message: 'Order ini sudah berstatus lunas/gratis.' },
        { status: 400 }
      );
    }

    const ext =
      file.type === 'application/pdf'
        ? 'pdf'
        : file.type === 'image/png'
        ? 'png'
        : file.type === 'image/webp'
        ? 'webp'
        : 'jpg';
    const filePath = `${payment.latber_event_id}/${orderId}-${Date.now()}.${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    const { error: uploadErr } = await supabase.storage
      .from('latber-payment-proofs')
      .upload(filePath, bytes, {
        contentType: file.type,
        upsert: true,
      });

    if (uploadErr) {
      console.error('[Latber Upload Proof] Storage error:', uploadErr);
      return NextResponse.json(
        {
          success: false,
          message:
            uploadErr.message ||
            'Gagal mengunggah bukti transfer. Pastikan bucket "latber-payment-proofs" sudah dibuat.',
        },
        { status: 500 }
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from('latber-payment-proofs')
      .getPublicUrl(filePath);
    const proofUrl = publicUrlData.publicUrl;

    const now = new Date().toISOString();
    const [{ error: updPayErr }, { error: updRegErr }] = await Promise.all([
      supabase
        .from('latber_payments')
        .update({
          payment_proof_url: proofUrl,
          status: 'waiting_verification',
          rejection_reason: null,
          updated_at: now,
        })
        .eq('id', payment.id),
      supabase
        .from('latber_registrations')
        .update({
          payment_status: 'waiting_verification',
          updated_at: now,
        })
        .eq('payment_id', payment.id),
    ]);

    if (updPayErr || updRegErr) {
      console.error('[Latber Upload Proof] DB update error:', updPayErr || updRegErr);
      return NextResponse.json(
        { success: false, message: 'File terunggah, namun gagal memperbarui status pembayaran.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Bukti transfer berhasil diunggah. Menunggu verifikasi admin.',
      data: {
        order_id: orderId,
        payment_proof_url: proofUrl,
        status: 'waiting_verification',
      },
    });
  } catch (err: any) {
    console.error('[Latber Upload Proof] Unexpected error:', err);
    return NextResponse.json(
      { success: false, message: err.message || 'Gagal memproses unggahan bukti transfer.' },
      { status: 500 }
    );
  }
}
