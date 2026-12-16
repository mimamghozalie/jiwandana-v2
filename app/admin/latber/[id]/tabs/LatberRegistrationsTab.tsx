'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  RefreshCw,
  Shirt,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  LATBER_STANDARD_SIZES,
  formatRupiah,
  getLatberRuleLabel,
  normalizeWhatsapp,
  type LatberEventRecord,
  type LatberPricingRule,
} from '@/lib/latberPricing';
import { buildLatberPaidWaMessage, buildLatberWaUrl } from '@/lib/latberWhatsApp';
import {
  formatDateTimeWib,
  regTypeBadge,
  statusBadge,
  type LatberDeleteTarget,
  type LatberJerseySummary,
  type ShowToastFn,
} from './types';

interface LatberRegistrationsTabProps {
  eventId: string;
  event: LatberEventRecord;
  rules: LatberPricingRule[];
  payments: any[];
  registrations: any[];
  jerseySummary: LatberJerseySummary;
  loadingRegs: boolean;
  generateBibOnPaid: boolean;
  setGenerateBibOnPaid: React.Dispatch<React.SetStateAction<boolean>>;
  onRefresh: () => Promise<void>;
  showToast: ShowToastFn;
}

export default function LatberRegistrationsTab({
  eventId,
  event,
  rules,
  payments,
  registrations,
  jerseySummary,
  loadingRegs,
  generateBibOnPaid,
  setGenerateBibOnPaid,
  onRefresh,
  showToast,
}: LatberRegistrationsTabProps) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [expandedPaymentIds, setExpandedPaymentIds] = useState<Set<string>>(new Set());
  const [deleteTarget, setDeleteTarget] = useState<LatberDeleteTarget | null>(null);
  const [deletingReg, setDeletingReg] = useState(false);
  const [proofModal, setProofModal] = useState<{
    url: string;
    orderId: string;
    label: string;
    totalPayment: number;
    paymentId: string;
    status: string;
  } | null>(null);

  const handleUpdatePaymentStatus = async (paymentId: string, status: 'paid' | 'rejected') => {
    let rejectionReason = '';
    if (status === 'rejected') {
      const input = window.prompt(
        'Masukkan alasan penolakan bukti transfer (akan dilihat peserta):',
        'Bukti transfer kurang jelas / nominal belum sesuai.'
      );
      if (input === null) return;
      rejectionReason = input;
    }

    try {
      const res = await fetch(`/api/admin/latber/${eventId}/registrations`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payment_id: paymentId,
          status,
          rejection_reason: rejectionReason,
          generate_bib: status === 'paid' ? generateBibOnPaid : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message);
      showToast(json.data?.bib_warning ? 'error' : 'success', json.message);
      onRefresh();
    } catch (err: any) {
      showToast('error', err.message || 'Gagal memperbarui status.');
    }
  };

  const handleConfirmDeleteParticipant = async () => {
    if (!deleteTarget) return;
    setDeletingReg(true);
    try {
      const res = await fetch(
        `/api/admin/latber/${eventId}/registrations?registration_id=${encodeURIComponent(deleteTarget.id)}`,
        { method: 'DELETE' }
      );
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || 'Gagal menghapus peserta.');
      showToast('success', json.message);
      setDeleteTarget(null);
      onRefresh();
    } catch (err: any) {
      showToast('error', err.message || 'Gagal menghapus peserta.');
    } finally {
      setDeletingReg(false);
    }
  };

  useEffect(() => {
    if (!deleteTarget && !proofModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (deleteTarget && !deletingReg) setDeleteTarget(null);
        else if (proofModal) setProofModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget, deletingReg, proofModal]);

  const filteredPayments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payments.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (modeFilter !== 'all' && p.registration_mode !== modeFilter) return false;
      if (!q) return true;
      const members = registrations.filter((r) => r.payment_id === p.id);
      return (
        String(p.order_id || '').toLowerCase().includes(q) ||
        String(p.community_name || '').toLowerCase().includes(q) ||
        String(p.pic_name || '').toLowerCase().includes(q) ||
        members.some(
          (m) =>
            String(m.nama_lengkap || '').toLowerCase().includes(q) ||
            String(m.no_whatsapp || '').toLowerCase().includes(q) ||
            String(m.no_bib || '').toLowerCase().includes(q)
        )
      );
    });
  }, [payments, registrations, statusFilter, modeFilter, searchQuery]);

  // Reset ke halaman 1 setiap kali filter atau ukuran halaman berubah
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, modeFilter, statusFilter, pageSize]);

  const totalItems = filteredPayments.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, totalItems);
  const paginatedPayments = useMemo(
    () => filteredPayments.slice(startIdx, endIdx),
    [filteredPayments, startIdx, endIdx]
  );

  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: Array<number | 'ellipsis'> = [1];
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    if (start > 2) pages.push('ellipsis');
    for (let i = start; i <= end; i += 1) pages.push(i);
    if (end < totalPages - 1) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  }, [totalPages, safePage]);

  const toggleExpand = (id: string) => {
    setExpandedPaymentIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const sizeCols =
    jerseySummary.sizes && jerseySummary.sizes.length > 0
      ? jerseySummary.sizes
      : [...LATBER_STANDARD_SIZES];

  return (
    <div className="space-y-5 text-xs">
      {/* Rekap Matriks Produksi Jersey */}
      <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-sans text-sm font-bold text-white flex items-center gap-2">
            <Shirt className="w-4 h-4 text-cyan-400" />
            <span>Rekap Produksi Jersey (Lunas / Gratis)</span>
          </h3>
          <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-mono font-bold">
            Total: {jerseySummary.total_paid} pcs
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse">
            <thead>
              <tr className="bg-black/30 text-slate-400 text-[11px] uppercase">
                <th className="py-2 px-3 text-left">Tipe Jersey</th>
                {sizeCols.map((s) => (
                  <th key={s} className="py-2 px-3 font-mono">{s}</th>
                ))}
                <th className="py-2 px-3 text-cyan-300">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono">
              {jerseySummary.rows && jerseySummary.rows.length > 0
                ? jerseySummary.rows.map((row) => {
                    const sub = sizeCols.reduce((sum, s) => sum + (row.counts[s] || 0), 0);
                    return (
                      <tr key={row.key}>
                        <td className="py-2 px-3 text-left font-sans font-semibold text-white whitespace-nowrap">
                          {getLatberRuleLabel(rules, 'jersey_type', row.jersey_type)}
                          {row.jersey_variant && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-mono text-[10px]">
                              {row.jersey_variant}
                            </span>
                          )}
                        </td>
                        {sizeCols.map((s) => (
                          <td key={s} className="py-2 px-3 text-slate-300">
                            {row.counts[s] || 0}
                          </td>
                        ))}
                        <td className="py-2 px-3 font-bold text-cyan-300">{sub}</td>
                      </tr>
                    );
                  })
                : ['short_sleeve', 'long_sleeve', 'singlet'].map((tKey) => {
                    const rowObj = jerseySummary.matrix[tKey] || {};
                    const sub = sizeCols.reduce((sum, s) => sum + (rowObj[s] || 0), 0);
                    return (
                      <tr key={tKey}>
                        <td className="py-2 px-3 text-left font-sans font-semibold text-white">
                          {getLatberRuleLabel(rules, 'jersey_type', tKey)}
                        </td>
                        {sizeCols.map((s) => (
                          <td key={s} className="py-2 px-3 text-slate-300">
                            {rowObj[s] || 0}
                          </td>
                        ))}
                        <td className="py-2 px-3 font-bold text-cyan-300">{sub}</td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Filter Order */}
      <div className="flex flex-wrap items-center gap-2.5">
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari Order ID, No. BIB, Nama, Komunitas, atau WA..."
          className="flex-1 min-w-[220px] px-3.5 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none focus:border-emerald-400"
        />
        <select
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
        >
          <option value="all">Semua Mode</option>
          <option value="individu">Individu</option>
          <option value="bulk">Komunitas / Bulk</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
        >
          <option value="all">Semua Status</option>
          <option value="waiting_verification">Menunggu Verifikasi</option>
          <option value="pending">Pending (Belum Upload)</option>
          <option value="paid">Lunas (Paid)</option>
          <option value="free">Gratis (Free)</option>
          <option value="rejected">Ditolak</option>
        </select>
        <button
          type="button"
          onClick={onRefresh}
          className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 cursor-pointer"
          title="Refresh pendaftar"
        >
          <RefreshCw className={`w-4 h-4 ${loadingRegs ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-200 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={generateBibOnPaid}
          onChange={(e) => setGenerateBibOnPaid(e.target.checked)}
          className="w-3.5 h-3.5 accent-emerald-500"
        />
        <span>
          Auto-generate No. BIB (<strong className="font-mono text-white">M-00001 / F-00001</strong>) saat klik{' '}
          <strong>Tandai Lunas</strong> (khusus paket Latber &amp; Latber + Jersey)
        </span>
      </label>

      {/* Daftar Transaksi / Batch */}
      <div className="space-y-3">
        {filteredPayments.length === 0 ? (
          <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-12 text-center text-slate-400">
            Belum ada transaksi yang sesuai filter.
          </div>
        ) : (
          paginatedPayments.map((p) => {
            const members = registrations.filter((r) => r.payment_id === p.id);
            const isExpanded = expandedPaymentIds.has(p.id);
            const primaryWa = normalizeWhatsapp(p.pic_whatsapp || members[0]?.no_whatsapp || '');
            const isPaid = p.status === 'paid';
            const paidWaMessage = isPaid
              ? buildLatberPaidWaMessage({
                  event,
                  payment: p,
                  participants: members,
                  rules,
                })
              : '';
            const waHref = buildLatberWaUrl(primaryWa, isPaid ? paidWaMessage : undefined);

            return (
              <div
                key={p.id}
                className="rounded-2xl bg-[#0c1829] border border-white/10 overflow-hidden"
              >
                <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-[#e9c176]">{p.order_id}</span>
                      <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[10px] font-bold uppercase text-slate-300">
                        {p.registration_mode === 'bulk'
                          ? `Bulk (${p.participant_count} org)`
                          : 'Individu'}
                      </span>
                      {(['latber', 'jersey_only', 'latber_jersey'] as const).map((t) => {
                        const count = members.filter((m) => m.registrasi_type === t).length;
                        if (count === 0) return null;
                        const label = getLatberRuleLabel(rules, 'registration', t);
                        return (
                          <span
                            key={t}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${regTypeBadge(t)}`}
                          >
                            {p.registration_mode === 'bulk' ? `${label} (${count})` : label}
                          </span>
                        );
                      })}
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge(p.status)}`}>
                        {p.status}
                      </span>
                    </div>
                    <div className="text-white font-semibold">
                      {p.registration_mode === 'bulk'
                        ? `${p.community_name} — PIC: ${p.pic_name}`
                        : members[0]?.nama_lengkap || '-'}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono flex flex-wrap gap-x-4">
                      <span>Total: <strong className="text-white">{formatRupiah(p.total_payment)}</strong></span>
                      <span>Admin: {formatRupiah(p.admin_fee)}</span>
                      <span>Daftar: {formatDateTimeWib(p.created_at)}</span>
                      {p.rejection_reason && (
                        <span className="text-rose-300">Alasan tolak: {p.rejection_reason}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    {p.payment_proof_url && (
                      <button
                        type="button"
                        onClick={() =>
                          setProofModal({
                            url: p.payment_proof_url,
                            orderId: p.order_id,
                            label:
                              p.registration_mode === 'bulk'
                                ? `${p.community_name} — PIC: ${p.pic_name}`
                                : members[0]?.nama_lengkap || '-',
                            totalPayment: Number(p.total_payment) || 0,
                            paymentId: p.id,
                            status: p.status,
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Bukti Transfer</span>
                      </button>
                    )}
                    {isPaid && paidWaMessage && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(paidWaMessage);
                            showToast('success', `Pesan WA konfirmasi ${p.order_id} berhasil disalin.`);
                          } catch {
                            showToast('error', 'Gagal menyalin pesan WhatsApp.');
                          }
                        }}
                        title="Salin template pesan WA konfirmasi lunas"
                        className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Pesan</span>
                      </button>
                    )}
                    {primaryWa && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={isPaid ? 'Kirim konfirmasi lunas + No. BIB via WhatsApp' : 'Hubungi via WhatsApp'}
                        className={`px-3 py-1.5 rounded-xl font-semibold border transition-colors ${
                          isPaid
                            ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/35'
                            : 'bg-white/5 hover:bg-white/10 text-slate-200 border-white/10'
                        }`}
                      >
                        {isPaid ? 'WA Konfirmasi' : 'WA'}
                      </a>
                    )}
                    {p.status !== 'paid' && p.status !== 'free' && (
                      <button
                        type="button"
                        onClick={() => handleUpdatePaymentStatus(p.id, 'paid')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Tandai Lunas</span>
                      </button>
                    )}
                    {(p.status === 'waiting_verification' || p.status === 'pending') && (
                      <button
                        type="button"
                        onClick={() => handleUpdatePaymentStatus(p.id, 'rejected')}
                        className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Tolak</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleExpand(p.id)}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                      title="Lihat detail peserta"
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-white/10 bg-black/30 p-4 overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead>
                        <tr className="text-slate-400 border-b border-white/10">
                          <th className="py-1.5 pr-3">No. BIB</th>
                          <th className="py-1.5 pr-3">Nama</th>
                          <th className="py-1.5 pr-3">Gender</th>
                          <th className="py-1.5 pr-3">Registrasi</th>
                          <th className="py-1.5 pr-3">Jersey</th>
                          <th className="py-1.5 pr-3">WhatsApp</th>
                          <th className="py-1.5 pr-3">iTRA / UTMB</th>
                          <th className="py-1.5 pr-3">Alamat</th>
                          <th className="py-1.5 pr-3 whitespace-nowrap">Waktu Daftar</th>
                          <th className="py-1.5 pr-3 text-right">Subtotal</th>
                          <th className="py-1.5 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {members.map((m) => (
                          <tr key={m.id}>
                            <td className="py-2 pr-3 font-mono whitespace-nowrap">
                              {m.no_bib ? (
                                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold">
                                  {m.no_bib}
                                </span>
                              ) : (
                                <span className="text-slate-500">-</span>
                              )}
                            </td>
                            <td className="py-2 pr-3 font-semibold text-white">
                              <div>{m.nama_lengkap}</div>
                              {m.nama_bib && (
                                <div className="text-[10px] font-mono text-[#e9c176]">
                                  Nama BIB: {m.nama_bib}
                                </div>
                              )}
                            </td>
                            <td className="py-2 pr-3 text-slate-300">{m.jenis_kelamin}</td>
                            <td className="py-2 pr-3 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${regTypeBadge(
                                  m.registrasi_type
                                )}`}
                              >
                                {getLatberRuleLabel(rules, 'registration', m.registrasi_type)}
                              </span>
                            </td>
                            <td className="py-2 pr-3 text-slate-300">
                              {m.registrasi_type === 'latber'
                                ? '-'
                                : `${getLatberRuleLabel(rules, 'jersey_type', m.jersey_type)}${
                                    m.jersey_variant ? ` / ${m.jersey_variant}` : ''
                                  } / ${m.ukuran_jersey}`}
                            </td>
                            <td className="py-2 pr-3 font-mono text-slate-300">{m.no_whatsapp}</td>
                            <td className="py-2 pr-3 text-[10px] font-mono text-slate-300 whitespace-nowrap">
                              {m.username_itra || m.id_itra || m.username_utmb || m.id_utmb ? (
                                <div className="space-y-0.5">
                                  {(m.username_itra || m.id_itra) && (
                                    <div>
                                      <span className="text-slate-400">iTRA:</span>{' '}
                                      {m.username_itra || '-'} ({m.id_itra || '-'})
                                    </div>
                                  )}
                                  {(m.username_utmb || m.id_utmb) && (
                                    <div>
                                      <span className="text-slate-400">UTMB:</span>{' '}
                                      {m.username_utmb || '-'} ({m.id_utmb || '-'})
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-500">-</span>
                              )}
                            </td>
                            <td className="py-2 pr-3 text-slate-400 max-w-[220px] truncate">{m.alamat}</td>
                            <td className="py-2 pr-3 font-mono text-[10px] text-slate-300 whitespace-nowrap">
                              {formatDateTimeWib(m.created_at)}
                            </td>
                            <td className="py-2 pr-3 text-right font-mono text-[#e9c176]">
                              {formatRupiah(m.total_amount)}
                            </td>
                            <td className="py-2 text-right whitespace-nowrap">
                              {m.payment_status === 'paid' || p.status === 'paid' ? (
                                <button
                                  type="button"
                                  disabled
                                  title="Peserta berstatus lunas (paid) tidak dapat dihapus"
                                  className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-500 opacity-40 cursor-not-allowed"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      id: m.id,
                                      nama_lengkap: m.nama_lengkap,
                                      order_id: p.order_id,
                                      no_bib: m.no_bib,
                                      member_count: members.length,
                                    })
                                  }
                                  title={`Hapus ${m.nama_lengkap}`}
                                  className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 border border-rose-500/25 text-rose-300 cursor-pointer transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Pagination Bar */}
      {totalItems > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#0c1829] border border-white/10 px-4 py-3 text-xs">
          <div className="flex items-center gap-3 flex-wrap text-slate-400">
            <span>
              Menampilkan{' '}
              <strong className="text-white font-mono">
                {startIdx + 1}–{endIdx}
              </strong>{' '}
              dari <strong className="text-white font-mono">{totalItems}</strong> transaksi
            </span>
            <label className="inline-flex items-center gap-1.5">
              <span>Per halaman:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value) || 10)}
                className="px-2 py-1 rounded-lg bg-black/40 border border-white/15 text-white font-mono outline-none"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </label>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {pageNumbers.map((num, idx) =>
              num === 'ellipsis' ? (
                <span key={`el-${idx}`} className="px-1.5 text-slate-500">
                  ...
                </span>
              ) : (
                <button
                  key={num}
                  type="button"
                  onClick={() => setCurrentPage(num)}
                  className={`min-w-[30px] h-[30px] px-2 rounded-lg font-mono font-bold border transition-colors cursor-pointer ${
                    num === safePage
                      ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                      : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
                  }`}
                >
                  {num}
                </button>
              )
            )}

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Modal Preview Bukti Transfer */}
      {proofModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 font-sans"
            onClick={() => setProofModal(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="proof-modal-title"
              className="w-full max-w-3xl max-h-[92vh] overflow-y-auto overscroll-contain rounded-3xl bg-[#0d1c32] border border-white/20 shadow-2xl text-xs text-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="sticky top-0 z-10 bg-[#0d1c32]/95 backdrop-blur-md px-5 py-4 border-b border-white/10 flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-[#e9c176]">{proofModal.orderId}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge(proofModal.status)}`}>
                      {proofModal.status}
                    </span>
                  </div>
                  <h3 id="proof-modal-title" className="font-sans text-base font-bold text-white truncate">
                    Bukti Transfer — {proofModal.label}
                  </h3>
                  <p className="text-[11px] font-mono text-slate-300">
                    Total Tagihan: <strong className="text-white">{formatRupiah(proofModal.totalPayment)}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setProofModal(null)}
                  aria-label="Tutup preview bukti transfer"
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Konten File (Gambar / PDF) */}
              <div className="p-4 sm:p-5">
                <div className="rounded-2xl overflow-hidden bg-black/45 border border-white/10 flex items-center justify-center p-2 min-h-[260px]">
                  {/\.pdf(\?|#|$)/i.test(proofModal.url.trim()) ? (
                    <iframe
                      src={proofModal.url}
                      title={`Bukti Transfer ${proofModal.orderId}`}
                      className="w-full h-[68vh] rounded-xl bg-white"
                    />
                  ) : (
                    <img
                      src={proofModal.url}
                      alt={`Bukti Transfer ${proofModal.orderId}`}
                      className="w-auto max-w-full h-auto max-h-[68vh] object-contain rounded-xl"
                    />
                  )}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="px-5 py-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
                <a
                  href={proofModal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sky-300 hover:underline font-semibold"
                >
                  <span>Buka Tab Baru</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                <div className="flex items-center gap-2 flex-wrap">
                  {(proofModal.status === 'waiting_verification' || proofModal.status === 'pending') && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = proofModal.paymentId;
                        setProofModal(null);
                        handleUpdatePaymentStatus(targetId, 'rejected');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Tolak</span>
                    </button>
                  )}
                  {proofModal.status !== 'paid' && proofModal.status !== 'free' && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = proofModal.paymentId;
                        setProofModal(null);
                        handleUpdatePaymentStatus(targetId, 'paid');
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Tandai Lunas</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setProofModal(null)}
                    className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 font-semibold cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Confirm Dialog Hapus Peserta */}
      {deleteTarget &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 font-sans"
            onClick={() => {
              if (!deletingReg) setDeleteTarget(null);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-participant-title"
              className="w-full max-w-md rounded-3xl bg-[#0d1c32] border border-rose-500/30 shadow-2xl p-6 space-y-4 text-xs text-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-rose-400" />
                </div>
                <div className="space-y-1">
                  <h3
                    id="delete-participant-title"
                    className="font-sans text-base font-bold text-white"
                  >
                    Hapus Peserta?
                  </h3>
                  <p className="text-slate-400">
                    Tindakan ini permanen dan data yang sudah dihapus tidak dapat dikembalikan.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-black/40 border border-white/10 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Nama Peserta</span>
                  <span className="font-bold text-white text-right">{deleteTarget.nama_lengkap}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Order ID</span>
                  <span className="font-mono text-[#e9c176]">{deleteTarget.order_id}</span>
                </div>
                {deleteTarget.no_bib && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">No. BIB</span>
                    <span className="font-mono font-bold text-emerald-300">
                      {deleteTarget.no_bib}
                    </span>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-amber-200/90 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
                {deleteTarget.member_count <= 1
                  ? 'Karena ini adalah satu-satunya peserta pada order ini, data transaksi pembayaran terkait juga akan ikut terhapus.'
                  : `Total tagihan dan jumlah peserta pada order ini akan otomatis dihitung ulang (${deleteTarget.member_count - 1} peserta tersisa).`}
              </p>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={deletingReg}
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 font-semibold cursor-pointer disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deletingReg}
                  onClick={handleConfirmDeleteParticipant}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deletingReg ? 'Menghapus...' : 'Ya, Hapus Peserta'}</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
