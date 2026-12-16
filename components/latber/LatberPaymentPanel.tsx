'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Check,
  Upload,
  Clock,
  AlertCircle,
  MessageCircle,
  RefreshCw,
  FileImage,
  ArrowLeft,
} from 'lucide-react';
import { formatRupiah, normalizeWhatsapp } from '@/lib/latberPricing';

export interface LatberPaymentViewData {
  order_id: string;
  payment: {
    id: string;
    order_id: string;
    registration_mode: 'individu' | 'bulk';
    pic_name?: string | null;
    pic_whatsapp?: string | null;
    community_name?: string | null;
    participant_count: number;
    provider: string;
    amount: number;
    admin_fee: number;
    total_payment: number;
    payment_proof_url?: string | null;
    status: string;
    rejection_reason?: string | null;
  };
  participants: any[];
  event: {
    title: string;
    slug: string;
    payment_mode: string;
    manual_payment_info?: string | null;
    manual_qris_url?: string | null;
    whatsapp_contact?: string | null;
  };
}

interface LatberPaymentPanelProps {
  data: LatberPaymentViewData;
  onRefreshStatus: (orderId: string) => Promise<void>;
  onResetToNew: () => void;
}

export default function LatberPaymentPanel({
  data,
  onRefreshStatus,
  onResetToNew,
}: LatberPaymentPanelProps) {
  const { payment, participants, event } = data;
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const handleCopy = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // ignore
    }
  };

  const handleUploadProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadErr('Pilih file foto atau PDF bukti transfer terlebih dahulu.');
      return;
    }
    setUploading(true);
    setUploadErr(null);
    setUploadSuccess(null);
    try {
      const fd = new FormData();
      fd.append('order_id', payment.order_id);
      fd.append('file', selectedFile);

      const res = await fetch('/api/latber/upload-proof', {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal mengunggah bukti transfer.');
      }
      setUploadSuccess('Bukti transfer berhasil diunggah! Menunggu verifikasi panitia.');
      setSelectedFile(null);
      await onRefreshStatus(payment.order_id);
    } catch (err: any) {
      setUploadErr(err.message || 'Gagal mengunggah bukti transfer.');
    } finally {
      setUploading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshStatus(payment.order_id);
    } finally {
      setRefreshing(false);
    }
  };

  const waAdmin = normalizeWhatsapp(event.whatsapp_contact || '6285186151653');
  const waText = encodeURIComponent(
    `Halo admin ${event.title}, saya ingin konfirmasi pembayaran Latber.\nOrder ID: ${payment.order_id}\nNama: ${
      payment.registration_mode === 'bulk'
        ? `${payment.pic_name ? `${payment.pic_name} - ` : ''}Komunitas ${payment.community_name || '-'} (${payment.participant_count} org)`
        : participants[0]?.nama_lengkap || '-'
    }\nTotal: ${formatRupiah(payment.total_payment)}\nStatus saat ini: ${payment.status}`
  );

  const isPaidOrFree = payment.status === 'paid' || payment.status === 'free';
  const isWaiting = payment.status === 'waiting_verification';
  const isRejected = payment.status === 'rejected';
  const canUpload = !isPaidOrFree && payment.provider === 'manual';

  return (
    <div className="bg-white border-2 border-black/10 rounded-3xl overflow-hidden shadow-xl">
      <div className="h-2 bg-gradient-to-r from-[#C9A227] via-[#ffd56b] to-[#C9A227]" />
      <div className="p-6 sm:p-8 space-y-6">
        {/* Status Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/5 pb-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider border bg-slate-50 border-black/10 text-slate-700">
              {isPaidOrFree ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              ) : isRejected ? (
                <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
              ) : (
                <Clock className="w-3.5 h-3.5 text-amber-600" />
              )}
              <span>
                {payment.status === 'free'
                  ? 'Terdaftar (Gratis)'
                  : payment.status === 'paid'
                  ? 'Pembayaran Lunas'
                  : payment.status === 'waiting_verification'
                  ? 'Menunggu Verifikasi Admin'
                  : payment.status === 'rejected'
                  ? 'Bukti Ditolak — Upload Ulang'
                  : 'Menunggu Pembayaran'}
              </span>
            </div>
            <h2 className="font-sans text-xl sm:text-2xl font-black text-slate-900">
              {isPaidOrFree ? 'Pendaftaran Berhasil!' : 'Instruksi Pembayaran & Bukti Transfer'}
            </h2>
            <p className="text-xs text-slate-500">
              Data pendaftaran Anda sudah tersimpan. Simpan Order ID ini untuk pengecekan status.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 self-start cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Cek Status</span>
          </button>
        </div>

        {/* Ringkasan Order ID & Total Bayar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="rounded-2xl bg-slate-50 border border-black/10 p-4 flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">
                Order ID
              </span>
              <span className="text-lg font-black font-mono text-slate-900">{payment.order_id}</span>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(payment.order_id, 'order')}
              className="p-2 rounded-lg bg-white border border-black/10 text-slate-600 hover:text-slate-900 cursor-pointer"
              title="Salin Order ID"
            >
              {copiedField === 'order' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>

          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-amber-800 block">
                Total yang Harus Dibayar
              </span>
              <span className="text-2xl font-black font-mono text-[#9c7811]">
                {payment.total_payment === 0 ? 'GRATIS' : formatRupiah(payment.total_payment)}
              </span>
              {payment.registration_mode === 'bulk' && (
                <span className="text-[10px] text-emerald-700 font-bold block">
                  Biaya admin rombongan: Rp 0
                </span>
              )}
            </div>
            {payment.total_payment > 0 && (
              <button
                type="button"
                onClick={() => handleCopy(String(Math.round(payment.total_payment)), 'amount')}
                className="p-2 rounded-lg bg-white border border-amber-300 text-amber-800 hover:bg-amber-100 cursor-pointer"
                title="Salin nominal"
              >
                {copiedField === 'amount' ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>

        {/* Alasan Penolakan (bila ditolak) */}
        {isRejected && payment.rejection_reason && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-xs text-rose-800 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <strong>Alasan penolakan:</strong> {payment.rejection_reason}
            </div>
          </div>
        )}

        {/* Instruksi Rekening Transfer Manual */}
        {!isPaidOrFree && payment.provider === 'manual' && (
          <div className="rounded-2xl bg-slate-900 text-white p-5 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[#ffd56b]">
              Rekening Tujuan Transfer Manual
            </div>
            <pre className="whitespace-pre-wrap font-mono text-sm leading-relaxed text-slate-100">
              {event.manual_payment_info || 'Silakan hubungi admin untuk informasi rekening transfer.'}
            </pre>
            {event.manual_qris_url && (
              <div className="pt-2">
                <img
                  src={event.manual_qris_url}
                  alt="QRIS Transfer Manual"
                  className="max-w-[220px] rounded-xl border border-white/20 bg-white p-2"
                />
              </div>
            )}
          </div>
        )}

        {/* Placeholder iPaymu Tahap 2 */}
        {!isPaidOrFree && payment.provider === 'ipaymu' && (
          <div className="rounded-2xl bg-sky-50 border border-sky-200 p-5 text-xs text-sky-900 space-y-1.5">
            <div className="font-bold">Mode Pembayaran QRIS iPaymu (Tahap 2)</div>
            <p>
              Data pendaftaran sudah tersimpan. Integrasi QR Code QRIS otomatis iPaymu akan aktif setelah kredensial API iPaymu dipasang pada server.
            </p>
          </div>
        )}

        {/* Form Upload Bukti Transfer (Tahap 1: muncul setelah daftar tersimpan) */}
        {canUpload && (
          <form onSubmit={handleUploadProof} className="rounded-2xl bg-slate-50 border-2 border-dashed border-slate-300 p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#C9A227]/15 text-[#9c7811] flex items-center justify-center shrink-0">
                <FileImage className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-sans text-sm font-bold text-slate-900">
                  {isWaiting ? 'Ganti Bukti Transfer (Opsional)' : 'Upload Bukti Transfer'}
                </h3>
                <p className="text-xs text-slate-500">
                  Format JPG, PNG, WebP, atau PDF (maks. 5 MB). Setelah diunggah, status otomatis menjadi menunggu verifikasi panitia.
                </p>
              </div>
            </div>

            {payment.payment_proof_url && (
              <div className="rounded-xl bg-white border border-black/10 p-3 flex items-center justify-between gap-3 text-xs">
                <span className="text-emerald-700 font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Bukti transfer sudah tersimpan
                </span>
                <a
                  href={payment.payment_proof_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sky-700 font-bold underline"
                >
                  Lihat File
                </a>
              </div>
            )}

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => {
                setSelectedFile(e.target.files?.[0] || null);
                setUploadErr(null);
              }}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#0d1c32] file:text-[#ffd56b] hover:file:bg-slate-800 cursor-pointer"
            />

            {uploadErr && (
              <div className="text-xs text-rose-700 font-semibold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{uploadErr}</span>
              </div>
            )}
            {uploadSuccess && (
              <div className="text-xs text-emerald-700 font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{uploadSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#0d1c32] hover:bg-slate-800 text-[#ffd56b] border border-[#C9A227] text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              <span>{uploading ? 'Mengunggah...' : 'Kirim Bukti Transfer'}</span>
            </button>
          </form>
        )}

        {/* Daftar Peserta Terdaftar */}
        <div className="space-y-2">
          <h3 className="font-sans text-xs uppercase font-bold tracking-wider text-slate-500">
            Ringkasan Peserta ({participants.length} orang)
          </h3>
          <div className="rounded-2xl border border-black/10 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-black/10 text-[11px] text-slate-500">
                  {isPaidOrFree && participants.some((p) => p.no_bib) && (
                    <th className="py-2.5 px-3">No. BIB</th>
                  )}
                  <th className="py-2.5 px-3">Nama</th>
                  <th className="py-2.5 px-3">Paket</th>
                  <th className="py-2.5 px-3">Jersey</th>
                  <th className="py-2.5 px-3 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {participants.map((p) => (
                  <tr key={p.id}>
                    {isPaidOrFree && participants.some((x) => x.no_bib) && (
                      <td className="py-2.5 px-3 font-mono font-black text-emerald-700 whitespace-nowrap">
                        {p.no_bib ? (
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200">
                            {p.no_bib}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal">-</span>
                        )}
                      </td>
                    )}
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{p.nama_lengkap}</td>
                    <td className="py-2.5 px-3 text-slate-600">{p.registrasi_type}</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {p.registrasi_type === 'latber'
                        ? '-'
                        : `${p.jersey_type}${p.jersey_variant ? ` / ${p.jersey_variant}` : ''} / ${p.ukuran_jersey}`}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      {formatRupiah(p.total_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-black/5">
          <button
            type="button"
            onClick={onResetToNew}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Daftar Peserta Lain</span>
          </button>

          <a
            href={`https://wa.me/${waAdmin}?text=${waText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Konfirmasi via WhatsApp Panitia</span>
          </a>
        </div>
      </div>
    </div>
  );
}
