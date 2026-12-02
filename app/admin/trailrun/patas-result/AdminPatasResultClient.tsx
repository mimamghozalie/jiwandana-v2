'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';
import {
  Timer,
  Search,
  RefreshCw,
  SlidersHorizontal,
  Columns,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Award,
  Users,
  CheckCircle2,
  AlertTriangle,
  X,
  RotateCcw,
} from 'lucide-react';
import {
  useTrailrunData,
  TrailrunSubNav,
  AdminFlashSaleModal,
} from '@/components/admin/trailrun';
import type { AdminPatasResultRecord } from '@/app/api/admin/trailrun/patas-result/route';

export interface PatasResultColumn {
  key: string;
  label: string;
  defaultVisible: boolean;
}

export const PATAS_RESULT_COLUMNS: PatasResultColumn[] = [
  { key: 'no', label: 'No', defaultVisible: true },
  { key: 'no_bib', label: 'No. BIB', defaultVisible: true },
  { key: 'nama', label: 'Nama Peserta', defaultVisible: true },
  { key: 'kategori', label: 'Kategori', defaultVisible: true },
  { key: 'gender', label: 'Gender', defaultVisible: true },
  { key: 'time', label: 'Finish Time', defaultVisible: true },
  { key: 'status', label: 'Status', defaultVisible: true },
  { key: 'rank', label: 'Rank Kategori', defaultVisible: true },
  { key: 'gender_rank', label: 'Rank Gender', defaultVisible: true },
  { key: 'id_itra', label: 'ID ITRA', defaultVisible: true },
  { key: 'tanggal_lahir', label: 'Tanggal Lahir', defaultVisible: true },
  { key: 'nama_bib', label: 'Nama di BIB', defaultVisible: false },
  { key: 'kota_komunitas', label: 'Kota & Komunitas', defaultVisible: false },
  { key: 'aksi', label: 'Lihat Piagam', defaultVisible: true },
];

type SortOption = 'no_bib_asc' | 'no_bib_desc' | 'rank_asc' | 'time_asc';

const VISIBLE_COLUMNS_STORAGE_KEY = 'jiwandana_patas_result_visible_columns';

function parseTimeToMs(timeStr: string | null): number {
  if (!timeStr) return Number.MAX_SAFE_INTEGER;
  const clean = timeStr.trim();
  if (!clean) return Number.MAX_SAFE_INTEGER;
  const [hms, frac = '0'] = clean.split('.');
  const parts = hms.split(':').map(Number);
  if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) {
    const [h, m, s] = parts;
    return (h * 3600 + m * 60 + s) * 1000 + Number(frac.padEnd(3, '0').slice(0, 3));
  }
  if (parts.length === 2 && parts.every((n) => !Number.isNaN(n))) {
    const [m, s] = parts;
    return (m * 60 + s) * 1000 + Number(frac.padEnd(3, '0').slice(0, 3));
  }
  return Number.MAX_SAFE_INTEGER;
}

function getStatusBadgeClass(status: string): string {
  if (status === 'Finished') {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
  }
  if (status === 'Over COT') {
    return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  }
  if (status === 'DNF') {
    return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
  }
  return 'bg-slate-500/15 text-slate-300 border-slate-500/30';
}

export default function AdminPatasResultClient() {
  // Global trailrun data untuk SubNav counters & actions
  const {
    data: allRegistrations,
    fetchData: refreshOverviewData,
    isRefreshing: isOverviewRefreshing,
    handleCleanupUnpaid,
    isCleaningUp,
  } = useTrailrunData();

  const [showFlashSaleModal, setShowFlashSaleModal] = useState(false);

  // Data patas_time_result
  const [rows, setRows] = useState<AdminPatasResultRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filter & Search & Sort state (default order by no_bib ascending)
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | '7K' | '12K'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Finished' | 'Over COT' | 'DNF'>('all');
  const [genderFilter, setGenderFilter] = useState<'all' | 'Laki-laki' | 'Perempuan'>('all');
  const [itraFilter, setItraFilter] = useState<'all' | 'ada' | 'kosong'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('no_bib_asc');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Filter Display by Column state
  const defaultColumnKeys = useMemo(
    () => PATAS_RESULT_COLUMNS.filter((c) => c.defaultVisible).map((c) => c.key),
    []
  );
  const [visibleColumns, setVisibleColumns] = useState<string[]>(defaultColumnKeys);
  const [showColumnFilter, setShowColumnFilter] = useState(false);
  const columnFilterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(VISIBLE_COLUMNS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const validSet = new Set(PATAS_RESULT_COLUMNS.map((c) => c.key));
        if (Array.isArray(parsed)) {
          const valid = parsed.filter((k) => typeof k === 'string' && validSet.has(k));
          if (valid.length > 0) setVisibleColumns(valid);
        }
      }
    } catch {
      // ignore localStorage read errors
    }
  }, []);

  const updateVisibleColumns = (cols: string[]) => {
    setVisibleColumns(cols);
    try {
      localStorage.setItem(VISIBLE_COLUMNS_STORAGE_KEY, JSON.stringify(cols));
    } catch {
      // ignore localStorage write errors
    }
  };

  const toggleColumn = (key: string) => {
    const next = visibleColumns.includes(key)
      ? visibleColumns.filter((k) => k !== key)
      : [...visibleColumns, key];
    if (next.length > 0) {
      updateVisibleColumns(next);
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (columnFilterRef.current && !columnFilterRef.current.contains(e.target as Node)) {
        setShowColumnFilter(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchResults = useCallback(async (silent = false) => {
    if (silent) setIsRefreshing(true);
    else setLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/admin/trailrun/patas-result', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal memuat data PATAS Time Result.');
      }
      setRows(json.data || []);
    } catch (err: any) {
      setErrorMsg(err.message || 'Terjadi kesalahan saat mengambil data.');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchResults(false);
  }, [fetchResults]);

  // Counter SubNav
  const { individuCount, kelompokBatchCount, totalKelompokPeserta } = useMemo(() => {
    let ind = 0;
    let kel = 0;
    const batchSet = new Set<string>();

    allRegistrations.forEach((r) => {
      const isKel =
        r.registration_type === 'bulk' ||
        Boolean(r.pic_name && r.pic_name.trim() !== '') ||
        Boolean(r.payment?.order_id?.startsWith('TR-BULK'));

      if (isKel) {
        kel += 1;
        batchSet.add(r.payment?.order_id || r.order_id || r.id);
      } else {
        ind += 1;
      }
    });

    return {
      individuCount: ind,
      kelompokBatchCount: batchSet.size,
      totalKelompokPeserta: kel,
    };
  }, [allRegistrations]);

  // Statistik global
  const stats = useMemo(() => {
    return {
      total: rows.length,
      finisher7k: rows.filter((r) => r.kategori === '7K' && r.status === 'Finished').length,
      finisher12k: rows.filter((r) => r.kategori === '12K' && r.status === 'Finished').length,
      nonFinisher: rows.filter((r) => r.status !== 'Finished').length,
      withItra: rows.filter((r) => Boolean(r.id_itra)).length,
    };
  }, [rows]);

  // Filtered + Sorted rows (default order by no_bib asc)
  const processedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = rows.filter((r) => {
      if (categoryFilter !== 'all' && r.kategori !== categoryFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (genderFilter !== 'all' && r.gender !== genderFilter) return false;
      if (itraFilter === 'ada' && !r.id_itra) return false;
      if (itraFilter === 'kosong' && r.id_itra) return false;

      if (q) {
        const bibMatch = r.no_bib.toLowerCase().includes(q);
        const nameMatch = r.nama.toLowerCase().includes(q);
        const nameBibMatch = (r.nama_bib || '').toLowerCase().includes(q);
        const itraMatch = (r.id_itra || '').toLowerCase().includes(q);
        if (!bibMatch && !nameMatch && !nameBibMatch && !itraMatch) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'no_bib_desc') {
        return b.no_bib.localeCompare(a.no_bib, 'en');
      }
      if (sortBy === 'rank_asc') {
        const ra = a.rank ?? Number.MAX_SAFE_INTEGER;
        const rb = b.rank ?? Number.MAX_SAFE_INTEGER;
        if (ra !== rb) return ra - rb;
        return a.no_bib.localeCompare(b.no_bib, 'en');
      }
      if (sortBy === 'time_asc') {
        const ma = parseTimeToMs(a.time);
        const mb = parseTimeToMs(b.time);
        if (ma !== mb) return ma - mb;
        return a.no_bib.localeCompare(b.no_bib, 'en');
      }
      return a.no_bib.localeCompare(b.no_bib, 'en');
    });
  }, [rows, searchQuery, categoryFilter, statusFilter, genderFilter, itraFilter, sortBy]);

  // Reset halaman ke 1 saat filter/search/sort berubah
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, categoryFilter, statusFilter, genderFilter, itraFilter, sortBy, pageSize]);

  const totalPages = pageSize === -1 ? 1 : Math.max(1, Math.ceil(processedRows.length / pageSize));
  const paginatedRows = useMemo(() => {
    if (pageSize === -1) return processedRows;
    const start = (currentPage - 1) * pageSize;
    return processedRows.slice(start, start + pageSize);
  }, [processedRows, currentPage, pageSize]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'all' ||
    statusFilter !== 'all' ||
    genderFilter !== 'all' ||
    itraFilter !== 'all' ||
    sortBy !== 'no_bib_asc';

  const resetAllFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setStatusFilter('all');
    setGenderFilter('all');
    setItraFilter('all');
    setSortBy('no_bib_asc');
  };

  const isColVisible = (key: string) => visibleColumns.includes(key);

  const handleHeaderSort = (target: 'no_bib' | 'time' | 'rank') => {
    if (target === 'no_bib') {
      setSortBy((prev) => (prev === 'no_bib_asc' ? 'no_bib_desc' : 'no_bib_asc'));
    } else if (target === 'time') {
      setSortBy('time_asc');
    } else {
      setSortBy('rank_asc');
    }
  };

  return (
    <div className="space-y-6 font-sans animate-[fadeIn_0.3s_ease-out]">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-[11px] font-bold uppercase tracking-wider mb-2">
            <Timer className="w-3.5 h-3.5" />
            <span>PATAS 2026 &bull; Time Result</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Data PATAS Time Result
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Pantau catatan waktu finish, status lomba, peringkat, ID ITRA, dan tanggal lahir peserta dengan pencarian terurut berdasarkan nomor BIB.
          </p>
        </div>
      </div>

      {/* SubNav Konsisten */}
      <TrailrunSubNav
        individuCount={individuCount}
        kelompokBatchCount={kelompokBatchCount}
        totalKelompokPeserta={totalKelompokPeserta}
        onRefresh={() => {
          fetchResults(true);
          refreshOverviewData();
        }}
        isRefreshing={isRefreshing || isOverviewRefreshing}
        onCleanup={handleCleanupUnpaid}
        isCleaningUp={isCleaningUp}
        onOpenFlashSale={() => setShowFlashSaleModal(true)}
      />

      {/* Error Alert */}
      {errorMsg && (
        <div className="p-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-300 text-xs font-semibold flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Kartu Ringkasan Statistik */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="rounded-2xl bg-[#0d1c32]/80 border border-white/10 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Total Baris Result</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-white">{stats.total}</div>
        </div>

        <div className="rounded-2xl bg-[#0d1c32]/80 border border-white/10 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Finisher 7K</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-300">{stats.finisher7k}</div>
        </div>

        <div className="rounded-2xl bg-[#0d1c32]/80 border border-white/10 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Finisher 12K</span>
            <CheckCircle2 className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-sky-300">{stats.finisher12k}</div>
        </div>

        <div className="rounded-2xl bg-[#0d1c32]/80 border border-white/10 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>Over COT / DNF</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-amber-300">{stats.nonFinisher}</div>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-2xl bg-[#0d1c32]/80 border border-cyan-500/25 p-4">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>ID ITRA Terisi</span>
            <Award className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-cyan-300">{stats.withItra}</div>
        </div>
      </div>

      {/* Panel Pencarian, Filter & Filter Kolom */}
      <div className="rounded-3xl bg-[#0b1628] border border-white/10 p-4 sm:p-5 space-y-4 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Input Pencarian (Default Order by no_bib) */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-cyan-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari No. BIB, Nama Peserta, atau ID ITRA (hasil terurut berdasarkan No. BIB)..."
              className="w-full pl-10 pr-9 py-2.5 bg-black/40 border border-white/15 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 rounded-xl text-xs sm:text-sm text-white placeholder-slate-500 outline-none transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                title="Hapus pencarian"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Kontrol Kanan: Urutan, Page Size, Filter Display by Column, Refresh */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Sort Order Selector (Default: Order by no_bib ASC) */}
            <div className="flex items-center gap-1.5 bg-black/40 border border-white/10 rounded-xl px-2.5 py-2">
              <ArrowUpDown className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="bg-transparent text-xs font-semibold text-slate-200 focus:outline-none cursor-pointer"
                title="Urutan data"
              >
                <option value="no_bib_asc" className="bg-[#0b1628]">Urut: No. BIB (A → Z)</option>
                <option value="no_bib_desc" className="bg-[#0b1628]">Urut: No. BIB (Z → A)</option>
                <option value="rank_asc" className="bg-[#0b1628]">Urut: Rank Tercepat</option>
                <option value="time_asc" className="bg-[#0b1628]">Urut: Finish Time Tercepat</option>
              </select>
            </div>

            {/* Page Size */}
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="px-3 py-2 bg-black/40 border border-white/10 rounded-xl text-xs font-semibold text-slate-200 focus:border-cyan-400 outline-none cursor-pointer"
              title="Jumlah baris per halaman"
            >
              <option value={25}>25 Baris</option>
              <option value={50}>50 Baris</option>
              <option value={100}>100 Baris</option>
              <option value={-1}>Tampilkan Semua</option>
            </select>

            {/* Filter Display by Column Dropdown */}
            <div className="relative" ref={columnFilterRef}>
              <button
                type="button"
                onClick={() => setShowColumnFilter((prev) => !prev)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-all cursor-pointer ${
                  showColumnFilter
                    ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300 ring-2 ring-cyan-500/30'
                    : 'bg-black/40 border-white/10 text-slate-200 hover:bg-white/5'
                }`}
                title="Pilih kolom tabel yang ingin ditampilkan"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400" />
                <span>Filter Kolom</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  {visibleColumns.length}
                </span>
              </button>

              {showColumnFilter && (
                <div className="absolute right-0 top-full mt-2 w-64 p-3 rounded-2xl bg-[#0e1d30] border border-white/15 shadow-2xl z-50 space-y-2.5 animate-[fadeIn_0.15s_ease-out]">
                  <div className="flex items-center justify-between pb-2 border-b border-white/10">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Columns className="w-3.5 h-3.5 text-cyan-400" />
                      Display by Column
                    </span>
                    <div className="flex items-center gap-1 text-[10px]">
                      <button
                        type="button"
                        onClick={() => updateVisibleColumns(PATAS_RESULT_COLUMNS.map((c) => c.key))}
                        className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer transition-colors"
                      >
                        Semua
                      </button>
                      <button
                        type="button"
                        onClick={() => updateVisibleColumns(defaultColumnKeys)}
                        className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer transition-colors"
                      >
                        Default
                      </button>
                    </div>
                  </div>

                  <div className="max-h-64 overflow-y-auto space-y-1 pr-1 divide-y divide-white/5">
                    {PATAS_RESULT_COLUMNS.map((col) => {
                      const isChecked = visibleColumns.includes(col.key);
                      return (
                        <label
                          key={col.key}
                          className={`flex items-center justify-between p-2 rounded-xl text-xs cursor-pointer select-none transition-colors ${
                            isChecked
                              ? 'bg-cyan-500/10 text-white font-medium border border-cyan-500/30'
                              : 'hover:bg-white/5 text-slate-400 border border-transparent'
                          }`}
                        >
                          <span className="truncate">{col.label}</span>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleColumn(col.key)}
                            className="w-4 h-4 rounded border-white/20 accent-cyan-500 cursor-pointer"
                          />
                        </label>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                    <span>
                      {visibleColumns.length} dari {PATAS_RESULT_COLUMNS.length} aktif
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowColumnFilter(false)}
                      className="px-3 py-1 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold rounded-lg text-xs cursor-pointer transition-all"
                    >
                      Tutup
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Tombol Refresh */}
            <button
              type="button"
              onClick={() => fetchResults(true)}
              disabled={isRefreshing || loading}
              className="p-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl border border-white/10 transition-colors cursor-pointer disabled:opacity-50"
              title="Refresh Data PATAS Time Result"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-cyan-400' : ''}`} />
            </button>
          </div>
        </div>

        {/* Filter Cepat Baris Kedua */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as any)}
            className="px-3 py-1.5 bg-black/40 border border-white/10 rounded-lg text-xs font-medium text-slate-300 focus:border-cyan-400 outline-none cursor-pointer"
          >
            <option value="all">Semua Kategori</option>
            <option value="7K">Kategori 7K</option>
            <option value="12K">Kategori 12K</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-3 py-1.5 bg-black/40 border border-white/10 rounded-lg text-xs font-medium text-slate-300 focus:border-cyan-400 outline-none cursor-pointer"
          >
            <option value="all">Semua Status</option>
            <option value="Finished">Finished</option>
            <option value="Over COT">Over COT</option>
            <option value="DNF">DNF</option>
          </select>

          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value as any)}
            className="px-3 py-1.5 bg-black/40 border border-white/10 rounded-lg text-xs font-medium text-slate-300 focus:border-cyan-400 outline-none cursor-pointer"
          >
            <option value="all">Semua Gender</option>
            <option value="Laki-laki">Laki-laki</option>
            <option value="Perempuan">Perempuan</option>
          </select>

          <select
            value={itraFilter}
            onChange={(e) => setItraFilter(e.target.value as any)}
            className="px-3 py-1.5 bg-black/40 border border-white/10 rounded-lg text-xs font-medium text-slate-300 focus:border-cyan-400 outline-none cursor-pointer"
          >
            <option value="all">Semua ID ITRA</option>
            <option value="ada">ID ITRA Terisi (is not null)</option>
            <option value="kosong">Tanpa ID ITRA</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Filter</span>
            </button>
          )}

          <div className="ml-auto text-[11px] text-slate-400 font-medium">
            Menampilkan <span className="text-white font-bold font-mono">{processedRows.length}</span> data
          </div>
        </div>
      </div>

      {/* Tabel Data PATAS Time Result */}
      <div className="rounded-3xl bg-[#0c1829] border border-white/10 overflow-hidden shadow-2xl">
        {loading ? (
          <div className="p-16 flex flex-col items-center justify-center gap-3 text-slate-400">
            <RefreshCw className="w-6 h-6 text-cyan-400 animate-spin" />
            <span className="text-xs font-semibold">Memuat data PATAS Time Result...</span>
          </div>
        ) : paginatedRows.length === 0 ? (
          <div className="p-16 text-center space-y-2">
            <Search className="w-8 h-8 text-slate-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-300">Tidak ada data yang cocok</p>
            <p className="text-xs text-slate-500">
              Coba ubah kata kunci pencarian No. BIB / Nama atau reset filter yang aktif.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-black/40 border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                  {isColVisible('no') && <th className="py-3.5 px-4 font-bold">No</th>}
                  {isColVisible('no_bib') && (
                    <th className="py-3.5 px-4 font-bold">
                      <button
                        type="button"
                        onClick={() => handleHeaderSort('no_bib')}
                        className="inline-flex items-center gap-1 hover:text-cyan-300 transition-colors cursor-pointer"
                      >
                        <span>No. BIB</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                  )}
                  {isColVisible('nama') && <th className="py-3.5 px-4 font-bold">Nama Peserta</th>}
                  {isColVisible('kategori') && <th className="py-3.5 px-4 font-bold">Kategori</th>}
                  {isColVisible('gender') && <th className="py-3.5 px-4 font-bold">Gender</th>}
                  {isColVisible('time') && (
                    <th className="py-3.5 px-4 font-bold">
                      <button
                        type="button"
                        onClick={() => handleHeaderSort('time')}
                        className="inline-flex items-center gap-1 hover:text-cyan-300 transition-colors cursor-pointer"
                      >
                        <span>Finish Time</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                  )}
                  {isColVisible('status') && <th className="py-3.5 px-4 font-bold">Status</th>}
                  {isColVisible('rank') && (
                    <th className="py-3.5 px-4 font-bold text-center">
                      <button
                        type="button"
                        onClick={() => handleHeaderSort('rank')}
                        className="inline-flex items-center gap-1 hover:text-cyan-300 transition-colors cursor-pointer"
                      >
                        <span>Rank</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                  )}
                  {isColVisible('gender_rank') && (
                    <th className="py-3.5 px-4 font-bold text-center">Gender Rank</th>
                  )}
                  {isColVisible('id_itra') && <th className="py-3.5 px-4 font-bold">ID ITRA</th>}
                  {isColVisible('tanggal_lahir') && (
                    <th className="py-3.5 px-4 font-bold">Tanggal Lahir</th>
                  )}
                  {isColVisible('nama_bib') && <th className="py-3.5 px-4 font-bold">Nama di BIB</th>}
                  {isColVisible('kota_komunitas') && (
                    <th className="py-3.5 px-4 font-bold">Kota &amp; Komunitas</th>
                  )}
                  {isColVisible('aksi') && (
                    <th className="py-3.5 px-4 font-bold text-right">Piagam</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {paginatedRows.map((row, idx) => {
                  const rowNum = pageSize === -1 ? idx + 1 : (currentPage - 1) * pageSize + idx + 1;
                  return (
                    <tr
                      key={`${row.id}-${row.no_bib}`}
                      className="hover:bg-white/[0.03] transition-colors"
                    >
                      {isColVisible('no') && (
                        <td className="py-3 px-4 font-mono text-slate-500">{rowNum}</td>
                      )}
                      {isColVisible('no_bib') && (
                        <td className="py-3 px-4 font-mono font-bold text-[#e9c176] whitespace-nowrap">
                          {row.no_bib}
                        </td>
                      )}
                      {isColVisible('nama') && (
                        <td className="py-3 px-4 font-semibold text-white min-w-[180px]">
                          {row.nama}
                        </td>
                      )}
                      {isColVisible('kategori') && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                              row.kategori === '12K'
                                ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                                : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                            }`}
                          >
                            {row.kategori}
                          </span>
                        </td>
                      )}
                      {isColVisible('gender') && (
                        <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{row.gender}</td>
                      )}
                      {isColVisible('time') && (
                        <td className="py-3 px-4 font-mono font-bold text-white whitespace-nowrap">
                          {row.time || <span className="text-slate-500">-</span>}
                        </td>
                      )}
                      {isColVisible('status') && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadgeClass(
                              row.status
                            )}`}
                          >
                            {row.status}
                          </span>
                        </td>
                      )}
                      {isColVisible('rank') && (
                        <td className="py-3 px-4 font-mono font-bold text-center text-slate-200">
                          {row.rank ? `#${row.rank}` : <span className="text-slate-600">-</span>}
                        </td>
                      )}
                      {isColVisible('gender_rank') && (
                        <td className="py-3 px-4 font-mono text-center text-slate-300">
                          {row.gender_rank ? (
                            `#${row.gender_rank}`
                          ) : (
                            <span className="text-slate-600">-</span>
                          )}
                        </td>
                      )}
                      {isColVisible('id_itra') && (
                        <td className="py-3 px-4 font-mono whitespace-nowrap">
                          {row.id_itra ? (
                            <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[11px] font-semibold">
                              {row.id_itra}
                            </span>
                          ) : (
                            <span className="text-slate-600">-</span>
                          )}
                        </td>
                      )}
                      {isColVisible('tanggal_lahir') && (
                        <td className="py-3 px-4 font-mono text-slate-300 whitespace-nowrap">
                          {row.tanggal_lahir || <span className="text-slate-600">-</span>}
                        </td>
                      )}
                      {isColVisible('nama_bib') && (
                        <td className="py-3 px-4 text-slate-300 whitespace-nowrap">
                          {row.nama_bib || <span className="text-slate-600">-</span>}
                        </td>
                      )}
                      {isColVisible('kota_komunitas') && (
                        <td className="py-3 px-4 text-slate-300 min-w-[160px]">
                          <div className="truncate">{row.kota || '-'}</div>
                          {row.nama_komunitas && row.nama_komunitas !== '-' && (
                            <div className="text-[10px] text-slate-400 truncate">
                              {row.nama_komunitas}
                            </div>
                          )}
                        </td>
                      )}
                      {isColVisible('aksi') && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <Link
                            href={`/trailrun/patas-2026/result?no_bib=${encodeURIComponent(row.no_bib)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-300 border border-white/10 hover:border-cyan-500/30 text-[11px] font-semibold transition-all"
                            title={`Buka halaman hasil resmi ${row.no_bib}`}
                          >
                            <span>Hasil</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {!loading && processedRows.length > 0 && pageSize !== -1 && (
          <div className="px-4 py-3.5 bg-black/30 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
            <div>
              Menampilkan{' '}
              <span className="text-white font-semibold">
                {(currentPage - 1) * pageSize + 1}
              </span>
              –
              <span className="text-white font-semibold">
                {Math.min(currentPage * pageSize, processedRows.length)}
              </span>{' '}
              dari <span className="text-white font-semibold">{processedRows.length}</span> peserta
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 disabled:opacity-40 cursor-pointer transition-colors flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>
              <span className="font-mono px-2 text-slate-200">
                Hal {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 disabled:opacity-40 cursor-pointer transition-colors flex items-center gap-1"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal Flash Sale untuk SubNav */}
      <AdminFlashSaleModal
        isOpen={showFlashSaleModal}
        onClose={() => setShowFlashSaleModal(false)}
      />
    </div>
  );
}
