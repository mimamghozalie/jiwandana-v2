'use client';

import React, { useMemo } from 'react';
import { BarChart3, RefreshCw, TrendingUp, Users, Wallet } from 'lucide-react';
import {
  formatRupiah,
  getLatberRuleLabel,
  type LatberEventRecord,
  type LatberPricingRule,
} from '@/lib/latberPricing';
import { regTypeBadge, statusBadge } from './types';

interface LatberPaymentStatsTabProps {
  event: LatberEventRecord;
  rules: LatberPricingRule[];
  payments: any[];
  registrations: any[];
  loadingRegs: boolean;
  onRefresh: () => Promise<void>;
}

const STATUS_META: Array<{ key: string; label: string; barColor: string }> = [
  { key: 'paid', label: 'Lunas (Paid)', barColor: 'bg-emerald-400' },
  { key: 'free', label: 'Gratis (Free)', barColor: 'bg-teal-400' },
  { key: 'waiting_verification', label: 'Menunggu Verifikasi', barColor: 'bg-amber-400' },
  { key: 'pending', label: 'Pending (Belum Upload)', barColor: 'bg-slate-400' },
  { key: 'rejected', label: 'Ditolak', barColor: 'bg-rose-400' },
  { key: 'cancelled', label: 'Dibatalkan', barColor: 'bg-rose-600' },
];

function getWibDateKey(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  // Format YYYY-MM-DD in Asia/Jakarta
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

function formatShortDateId(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
  });
}

export default function LatberPaymentStatsTab({
  event,
  rules,
  payments,
  registrations,
  loadingRegs,
  onRefresh,
}: LatberPaymentStatsTabProps) {
  const stats = useMemo(() => {
    const paidPays = payments.filter((p) => p.status === 'paid');
    const pendingPays = payments.filter(
      (p) => p.status === 'pending' || p.status === 'waiting_verification'
    );

    const paidRevenue = paidPays.reduce((s, p) => s + (Number(p.total_payment) || 0), 0);
    const paidAdminFee = paidPays.reduce((s, p) => s + (Number(p.admin_fee) || 0), 0);
    const pendingRevenue = pendingPays.reduce((s, p) => s + (Number(p.total_payment) || 0), 0);
    const avgPaidOrder = paidPays.length > 0 ? paidRevenue / paidPays.length : 0;

    const paidOrFreeRegs = registrations.filter(
      (r) => r.payment_status === 'paid' || r.payment_status === 'free'
    );
    const pendingRegs = registrations.filter(
      (r) => r.payment_status === 'pending' || r.payment_status === 'waiting_verification'
    );
    const rejectedRegs = registrations.filter(
      (r) => r.payment_status === 'rejected' || r.payment_status === 'cancelled'
    );

    // Breakdown per status
    const statusRows = STATUS_META.map((meta) => {
      const stPays = payments.filter((p) => p.status === meta.key);
      const stRegs = registrations.filter((r) => r.payment_status === meta.key);
      const totalRp = stPays.reduce((s, p) => s + (Number(p.total_payment) || 0), 0);
      return {
        ...meta,
        orders: stPays.length,
        participants: stRegs.length,
        amount: totalRp,
      };
    });

    // Breakdown per paket (lunas / free)
    const regTypes = ['latber', 'jersey_only', 'latber_jersey'] as const;
    const packageRows = regTypes.map((t) => {
      const rows = paidOrFreeRegs.filter((r) => r.registrasi_type === t);
      const amount = rows.reduce((s, r) => s + (Number(r.total_amount) || 0), 0);
      return {
        key: t,
        label: getLatberRuleLabel(rules, 'registration', t),
        count: rows.length,
        amount,
      };
    });

    // Individu vs Bulk
    const modeRows = (['individu', 'bulk'] as const).map((m) => {
      const mPays = payments.filter((p) => p.registration_mode === m);
      const mPaidPays = mPays.filter((p) => p.status === 'paid');
      const mParticipants = mPays.reduce((s, p) => s + (Number(p.participant_count) || 0), 0);
      const mPaidRevenue = mPaidPays.reduce((s, p) => s + (Number(p.total_payment) || 0), 0);
      return {
        mode: m,
        label: m === 'bulk' ? 'Komunitas / Bulk' : 'Individu',
        orders: mPays.length,
        paidOrders: mPaidPays.length,
        participants: mParticipants,
        paidRevenue: mPaidRevenue,
      };
    });

    // Gender (lunas/free)
    const maleCount = paidOrFreeRegs.filter((r) => r.jenis_kelamin === 'Laki-laki').length;
    const femaleCount = paidOrFreeRegs.filter((r) => r.jenis_kelamin === 'Perempuan').length;

    // Active quota usage (sesuai lib/latberServer.ts)
    const activeRegs = registrations.filter((r) =>
      ['pending', 'waiting_verification', 'paid', 'free'].includes(r.payment_status)
    );
    const usedLatber = activeRegs.filter(
      (r) => r.registrasi_type === 'latber' || r.registrasi_type === 'latber_jersey'
    ).length;
    const usedJersey = activeRegs.filter(
      (r) => r.registrasi_type === 'jersey_only' || r.registrasi_type === 'latber_jersey'
    ).length;

    // Tren harian (WIB) dari registrasi
    const dayMap: Record<string, { date: string; count: number; paidAmount: number }> = {};
    registrations.forEach((r) => {
      const key = getWibDateKey(r.created_at);
      if (!key) return;
      if (!dayMap[key]) dayMap[key] = { date: key, count: 0, paidAmount: 0 };
      dayMap[key].count += 1;
      if (r.payment_status === 'paid') {
        dayMap[key].paidAmount += Number(r.total_amount) || 0;
      }
    });
    const dailyRows = Object.values(dayMap)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14);

    return {
      paidRevenue,
      paidAdminFee,
      pendingRevenue,
      avgPaidOrder,
      paidOrdersCount: paidPays.length,
      pendingOrdersCount: pendingPays.length,
      paidOrFreeCount: paidOrFreeRegs.length,
      pendingCount: pendingRegs.length,
      rejectedCount: rejectedRegs.length,
      statusRows,
      packageRows,
      modeRows,
      maleCount,
      femaleCount,
      usedLatber,
      usedJersey,
      dailyRows,
    };
  }, [payments, registrations, rules]);

  const maxStatusAmount = Math.max(1, ...stats.statusRows.map((r) => r.amount));
  const maxDailyCount = Math.max(1, ...stats.dailyRows.map((r) => r.count));
  const totalGender = Math.max(1, stats.maleCount + stats.femaleCount);
  const quotaLatber =
    event.quota_latber !== null && event.quota_latber !== undefined
      ? Number(event.quota_latber)
      : null;
  const quotaJersey =
    event.quota_jersey !== null && event.quota_jersey !== undefined
      ? Number(event.quota_jersey)
      : null;

  return (
    <div className="space-y-5 text-xs">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-white font-bold text-sm">
          <BarChart3 className="w-4 h-4 text-[#e9c176]" />
          <span>Ringkasan Keuangan &amp; Statistik Pendaftaran</span>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingRegs ? 'animate-spin' : ''}`} />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-[#0c1829] border border-emerald-500/25 p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
            <span>Pemasukan Lunas (Paid)</span>
            <Wallet className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl font-black font-mono text-emerald-300">
            {formatRupiah(stats.paidRevenue)}
          </div>
          <span className="text-[10px] text-slate-400">
            Dari {stats.paidOrdersCount} order lunas
          </span>
        </div>

        <div className="rounded-2xl bg-[#0c1829] border border-amber-500/25 p-4 space-y-1">
          <span className="text-[11px] font-semibold text-slate-400 block">
            Potensi Belum Lunas
          </span>
          <div className="text-xl font-black font-mono text-amber-300">
            {formatRupiah(stats.pendingRevenue)}
          </div>
          <span className="text-[10px] text-slate-400">
            {stats.pendingOrdersCount} order pending / verifikasi
          </span>
        </div>

        <div className="rounded-2xl bg-[#0c1829] border border-white/10 p-4 space-y-1">
          <span className="text-[11px] font-semibold text-slate-400 block">
            Total Admin Fee (Lunas)
          </span>
          <div className="text-xl font-black font-mono text-[#e9c176]">
            {formatRupiah(stats.paidAdminFee)}
          </div>
          <span className="text-[10px] text-slate-400">
            Rata-rata order: {formatRupiah(stats.avgPaidOrder)}
          </span>
        </div>

        <div className="rounded-2xl bg-[#0c1829] border border-cyan-500/25 p-4 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
            <span>Total Peserta</span>
            <Users className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-xl font-black font-mono text-white">
            {registrations.length} orang
          </div>
          <span className="text-[10px] text-slate-400">
            <span className="text-emerald-300">{stats.paidOrFreeCount} valid</span> •{' '}
            <span className="text-amber-300">{stats.pendingCount} pending</span> •{' '}
            <span className="text-rose-300">{stats.rejectedCount} batal</span>
          </span>
        </div>
      </div>

      {/* Breakdown Status & Paket */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Per Status */}
        <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3.5">
          <h3 className="font-sans text-sm font-bold text-white">Breakdown per Status Pembayaran</h3>
          <div className="space-y-3">
            {stats.statusRows.map((row) => {
              const pct = row.amount > 0 ? Math.max(3, Math.round((row.amount / maxStatusAmount) * 100)) : 0;
              return (
                <div key={row.key} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge(row.key)}`}>
                        {row.key}
                      </span>
                      <span className="text-slate-300 text-[11px]">
                        {row.orders} order • {row.participants} org
                      </span>
                    </div>
                    <span className="font-mono font-bold text-white">
                      {formatRupiah(row.amount)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${row.barColor} transition-all`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Per Paket Registrasi (Lunas/Free) */}
        <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3.5">
          <h3 className="font-sans text-sm font-bold text-white">
            Breakdown Paket (Lunas / Gratis)
          </h3>
          <div className="space-y-3">
            {stats.packageRows.map((row) => {
              const pct =
                stats.paidOrFreeCount > 0
                  ? Math.round((row.count / stats.paidOrFreeCount) * 100)
                  : 0;
              return (
                <div
                  key={row.key}
                  className="p-3.5 rounded-2xl bg-black/30 border border-white/10 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${regTypeBadge(row.key)}`}>
                      {row.label}
                    </span>
                    <span className="font-mono font-bold text-[#e9c176]">
                      {formatRupiah(row.amount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>
                      <strong className="text-white font-mono">{row.count}</strong> peserta valid ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-cyan-400 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mode, Gender, & Kuota */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Individu vs Bulk */}
        <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3">
          <h3 className="font-sans text-sm font-bold text-white">Individu vs Bulk</h3>
          <div className="space-y-2.5">
            {stats.modeRows.map((m) => (
              <div
                key={m.mode}
                className="p-3 rounded-2xl bg-black/30 border border-white/10 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">{m.label}</span>
                  <span className="font-mono text-[#e9c176] font-bold">
                    {formatRupiah(m.paidRevenue)}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 font-mono">
                  {m.orders} order ({m.paidOrders} lunas) • {m.participants} peserta
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Gender */}
        <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3">
          <h3 className="font-sans text-sm font-bold text-white">Gender (Lunas / Gratis)</h3>
          <div className="space-y-3 pt-1">
            {[
              { label: 'Laki-laki', count: stats.maleCount, color: 'bg-sky-400' },
              { label: 'Perempuan', count: stats.femaleCount, color: 'bg-pink-400' },
            ].map((g) => {
              const pct =
                stats.paidOrFreeCount > 0 ? Math.round((g.count / totalGender) * 100) : 0;
              return (
                <div key={g.label} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{g.label}</span>
                    <span className="font-mono text-slate-300">
                      <strong className="text-white">{g.count}</strong> org ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/5 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${g.color} transition-all`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Kuota */}
        <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3">
          <h3 className="font-sans text-sm font-bold text-white">Pemakaian Kuota Aktif</h3>
          <div className="space-y-3 pt-1">
            {[
              { label: 'Kuota Latber', used: stats.usedLatber, max: quotaLatber, color: 'bg-emerald-400' },
              { label: 'Kuota PO Jersey', used: stats.usedJersey, max: quotaJersey, color: 'bg-cyan-400' },
            ].map((q) => {
              const pct = q.max && q.max > 0 ? Math.min(100, Math.round((q.used / q.max) * 100)) : 0;
              return (
                <div key={q.label} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{q.label}</span>
                    <span className="font-mono text-slate-300">
                      <strong className="text-white">{q.used}</strong> /{' '}
                      {q.max !== null ? q.max : '∞'}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-white/5 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${q.color} transition-all`}
                      style={{ width: q.max !== null ? `${pct}%` : '0%' }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 block">
                    {q.max !== null
                      ? `Sisa ${Math.max(0, q.max - q.used)} slot (${pct}% terpakai)`
                      : 'Tidak ada batas kuota'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tren Pendaftaran Harian */}
      <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="font-sans text-sm font-bold text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <span>Tren Pendaftaran Harian (WIB — 14 Hari Aktif Terakhir)</span>
          </h3>
        </div>

        {stats.dailyRows.length === 0 ? (
          <p className="text-slate-500 py-6 text-center">Belum ada data pendaftaran untuk ditampilkan.</p>
        ) : (
          <div className="overflow-x-auto">
            <div className="flex items-end gap-2.5 min-w-[460px] h-44 pt-6 pb-1 px-1">
              {stats.dailyRows.map((d) => {
                const heightPct = Math.max(8, Math.round((d.count / maxDailyCount) * 100));
                return (
                  <div key={d.date} className="flex-1 min-w-[44px] h-full flex flex-col items-center justify-end gap-1.5 group">
                    <span className="text-[10px] font-mono font-bold text-white">
                      {d.count}
                    </span>
                    <div
                      className="w-full max-w-[42px] rounded-t-xl bg-gradient-to-t from-emerald-600/80 to-cyan-400/90 border border-cyan-300/30 transition-all group-hover:brightness-110"
                      style={{ height: `${heightPct}%` }}
                      title={`${formatShortDateId(d.date)}: ${d.count} pendaftar • Lunas ${formatRupiah(d.paidAmount)}`}
                    />
                    <span className="text-[10px] font-mono text-slate-400 whitespace-nowrap">
                      {formatShortDateId(d.date)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
