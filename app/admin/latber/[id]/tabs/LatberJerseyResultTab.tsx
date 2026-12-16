'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
  Shirt,
} from 'lucide-react';
import {
  LATBER_STANDARD_SIZES,
  getLatberRuleLabel,
  sortLatberJerseySizes,
  type LatberEventRecord,
  type LatberPricingRule,
} from '@/lib/latberPricing';
import { formatDateTimeWib, regTypeBadge, statusBadge, type ShowToastFn } from './types';

interface LatberJerseyResultTabProps {
  event: LatberEventRecord;
  rules: LatberPricingRule[];
  registrations: any[];
  loadingRegs: boolean;
  onRefresh: () => Promise<void>;
  showToast: ShowToastFn;
}

type ScopeMode = 'paid_free' | 'all_active';

interface MatrixRow {
  key: string;
  jersey_type: string;
  jersey_variant: string | null;
  counts: Record<string, number>;
  total: number;
}

function getVariantBadgeClass(variant?: string | null): string {
  const v = String(variant || '').trim().toUpperCase();
  if (v.includes('GREEN') || v.includes('HIJAU')) {
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
  }
  if (v.includes('BLACK') || v.includes('HITAM')) {
    return 'bg-slate-700/60 text-white border-slate-400/40';
  }
  if (v.includes('BLUE') || v.includes('BIRU') || v.includes('NAVY')) {
    return 'bg-sky-500/15 text-sky-300 border-sky-500/35';
  }
  if (v.includes('RED') || v.includes('MERAH')) {
    return 'bg-rose-500/15 text-rose-300 border-rose-500/35';
  }
  if (v.includes('YELLOW') || v.includes('GOLD') || v.includes('KUNING')) {
    return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
  }
  if (v.includes('WHITE') || v.includes('PUTIH')) {
    return 'bg-white/15 text-white border-white/40';
  }
  return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30';
}

function getVariantCanvasColor(variant?: string | null): { bg: string; text: string } {
  const v = String(variant || '').trim().toUpperCase();
  if (v.includes('GREEN') || v.includes('HIJAU')) return { bg: '#065f46', text: '#a7f3d0' };
  if (v.includes('BLACK') || v.includes('HITAM')) return { bg: '#1e293b', text: '#f8fafc' };
  if (v.includes('BLUE') || v.includes('BIRU') || v.includes('NAVY')) return { bg: '#075985', text: '#bae6fd' };
  if (v.includes('RED') || v.includes('MERAH')) return { bg: '#881337', text: '#fecdd3' };
  if (v.includes('YELLOW') || v.includes('GOLD') || v.includes('KUNING')) return { bg: '#78350f', text: '#fde68a' };
  if (v.includes('WHITE') || v.includes('PUTIH')) return { bg: '#475569', text: '#ffffff' };
  return { bg: '#155e75', text: '#a5f3fc' };
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}...`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}...`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export default function LatberJerseyResultTab({
  event,
  rules,
  registrations,
  loadingRegs,
  onRefresh,
  showToast,
}: LatberJerseyResultTabProps) {
  const [scope, setScope] = useState<ScopeMode>('paid_free');
  const [includeParticipantsInExport, setIncludeParticipantsInExport] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterVariant, setFilterVariant] = useState('all');
  const [filterSize, setFilterSize] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const jerseyRegsAll = useMemo(
    () =>
      registrations.filter(
        (r) =>
          (r.registrasi_type === 'jersey_only' || r.registrasi_type === 'latber_jersey') &&
          r.jersey_type &&
          r.ukuran_jersey
      ),
    [registrations]
  );

  const paidJerseyCount = useMemo(
    () =>
      jerseyRegsAll.filter(
        (r) => r.payment_status === 'paid' || r.payment_status === 'free'
      ).length,
    [jerseyRegsAll]
  );

  const pendingJerseyCount = useMemo(
    () =>
      jerseyRegsAll.filter(
        (r) => r.payment_status === 'pending' || r.payment_status === 'waiting_verification'
      ).length,
    [jerseyRegsAll]
  );

  const scopedRegs = useMemo(() => {
    if (scope === 'paid_free') {
      return jerseyRegsAll.filter(
        (r) => r.payment_status === 'paid' || r.payment_status === 'free'
      );
    }
    return jerseyRegsAll.filter((r) =>
      ['paid', 'free', 'pending', 'waiting_verification'].includes(r.payment_status)
    );
  }, [jerseyRegsAll, scope]);

  const { matrixRows, sizeCols, sizeTotals, grandTotal, variantOptions, typeOptions } = useMemo(() => {
    const rowMap: Record<string, MatrixRow> = {};
    const sizes: string[] = [...LATBER_STANDARD_SIZES];
    const totalsBySize: Record<string, number> = {};
    const variantsSet = new Set<string>();
    const typesSet = new Set<string>();

    scopedRegs.forEach((r) => {
      const typeKey = String(r.jersey_type);
      const sizeKey = String(r.ukuran_jersey).trim().toUpperCase();
      const cleanVariant = r.jersey_variant ? String(r.jersey_variant).trim() : null;
      const rowKey = cleanVariant ? `${typeKey}::${cleanVariant.toUpperCase()}` : typeKey;

      sizes.push(sizeKey);
      typesSet.add(typeKey);
      if (cleanVariant) variantsSet.add(cleanVariant.toUpperCase());

      if (!rowMap[rowKey]) {
        rowMap[rowKey] = {
          key: rowKey,
          jersey_type: typeKey,
          jersey_variant: cleanVariant,
          counts: {},
          total: 0,
        };
      }
      rowMap[rowKey].counts[sizeKey] = (rowMap[rowKey].counts[sizeKey] || 0) + 1;
      rowMap[rowKey].total += 1;
      totalsBySize[sizeKey] = (totalsBySize[sizeKey] || 0) + 1;
    });

    const sortedSizes = sortLatberJerseySizes(sizes);
    const typeOrder: Record<string, number> = { short_sleeve: 1, long_sleeve: 2, singlet: 3 };
    const rows = Object.values(rowMap).sort((a, b) => {
      const oa = typeOrder[a.jersey_type] ?? 99;
      const ob = typeOrder[b.jersey_type] ?? 99;
      if (oa !== ob) return oa - ob;
      return (a.jersey_variant || '').localeCompare(b.jersey_variant || '');
    });

    return {
      matrixRows: rows,
      sizeCols: sortedSizes,
      sizeTotals: totalsBySize,
      grandTotal: scopedRegs.length,
      variantOptions: Array.from(variantsSet).sort(),
      typeOptions: Array.from(typesSet).sort(
        (a, b) => (typeOrder[a] ?? 99) - (typeOrder[b] ?? 99)
      ),
    };
  }, [scopedRegs]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedRegs
      .filter((r) => {
        if (filterType !== 'all' && r.jersey_type !== filterType) return false;
        if (filterVariant !== 'all') {
          const v = r.jersey_variant ? String(r.jersey_variant).trim().toUpperCase() : '__NONE__';
          if (v !== filterVariant) return false;
        }
        if (filterSize !== 'all' && String(r.ukuran_jersey).trim().toUpperCase() !== filterSize) {
          return false;
        }
        if (!q) return true;
        return (
          String(r.nama_lengkap || '').toLowerCase().includes(q) ||
          String(r.no_bib || '').toLowerCase().includes(q) ||
          String(r.order_id || '').toLowerCase().includes(q) ||
          String(r.jersey_variant || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const typeOrder: Record<string, number> = { short_sleeve: 1, long_sleeve: 2, singlet: 3 };
        const tDiff = (typeOrder[a.jersey_type] ?? 99) - (typeOrder[b.jersey_type] ?? 99);
        if (tDiff !== 0) return tDiff;
        const vDiff = String(a.jersey_variant || '').localeCompare(String(b.jersey_variant || ''));
        if (vDiff !== 0) return vDiff;
        return String(a.nama_lengkap || '').localeCompare(String(b.nama_lengkap || ''));
      });
  }, [scopedRegs, filterType, filterVariant, filterSize, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [scope, filterType, filterVariant, filterSize, searchQuery, pageSize]);

  const totalItems = filteredList.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, totalItems);
  const paginatedList = filteredList.slice(startIdx, endIdx);

  const handleExportPng = async () => {
    setExporting(true);
    try {
      const padding = 40;
      const baseWidth = Math.max(1160, 460 + sizeCols.length * 88 + 140);
      const matrixRowH = 44;
      const matrixRowsCount = Math.max(1, matrixRows.length);
      const matrixSectionH = 56 + 42 + matrixRowsCount * matrixRowH + 46;

      // Summary cards (variant + size)
      const summarySectionH = 128;

      // Participant list (batasi aman agar tinggi canvas tidak melewati limit browser ~16.384px)
      const maxExportRows = 220;
      const listToDraw = includeParticipantsInExport ? filteredList.slice(0, maxExportRows) : [];
      const isTruncated = includeParticipantsInExport && filteredList.length > maxExportRows;
      const listRowH = 34;
      const listSectionH = includeParticipantsInExport
        ? 56 + 38 + Math.max(1, listToDraw.length) * listRowH + (isTruncated ? 34 : 0) + 20
        : 0;

      const headerH = 132;
      const footerH = 48;
      const totalHeight =
        padding + headerH + 24 + matrixSectionH + 24 + summarySectionH + (listSectionH ? 24 + listSectionH : 0) + footerH + padding;

      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = baseWidth * scale;
      canvas.height = totalHeight * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas context tidak tersedia.');
      ctx.scale(scale, scale);

      const fontSans = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
      const fontMono = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

      // Background
      ctx.fillStyle = '#07111f';
      ctx.fillRect(0, 0, baseWidth, totalHeight);

      let y = padding;

      // Header Card
      drawRoundedRect(ctx, padding, y, baseWidth - padding * 2, headerH, 20);
      const hdrGrad = ctx.createLinearGradient(padding, y, baseWidth - padding, y + headerH);
      hdrGrad.addColorStop(0, '#0f2542');
      hdrGrad.addColorStop(1, '#0c1829');
      ctx.fillStyle = hdrGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(233, 193, 118, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#e9c176';
      ctx.font = `700 12px ${fontSans}`;
      ctx.fillText('REKAP PRODUKSI JERSEY — JIWANDANA', padding + 28, y + 36);

      ctx.fillStyle = '#ffffff';
      ctx.font = `800 28px ${fontSans}`;
      ctx.fillText(truncateText(ctx, event.title, baseWidth - padding * 2 - 260), padding + 28, y + 72);

      const scopeLabel =
        scope === 'paid_free'
          ? 'Status: Lunas (Paid) & Gratis (Free)'
          : 'Status: Semua Aktif (termasuk Pending)';
      ctx.fillStyle = '#94a3b8';
      ctx.font = `500 13px ${fontSans}`;
      ctx.fillText(
        `${scopeLabel}  •  Export: ${formatDateTimeWib(new Date().toISOString())}`,
        padding + 28,
        y + 102
      );

      // Total Badge di kanan header
      const badgeW = 190;
      const badgeH = 74;
      const badgeX = baseWidth - padding - badgeW - 24;
      const badgeY = y + (headerH - badgeH) / 2;
      drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 16);
      ctx.fillStyle = 'rgba(6, 182, 212, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#67e8f9';
      ctx.font = `700 11px ${fontSans}`;
      ctx.fillText('TOTAL JERSEY', badgeX + badgeW / 2, badgeY + 26);
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 30px ${fontMono}`;
      ctx.fillText(`${grandTotal} pcs`, badgeX + badgeW / 2, badgeY + 58);
      ctx.textAlign = 'left';

      y += headerH + 24;

      // Matriks Produksi Card
      const cardW = baseWidth - padding * 2;
      drawRoundedRect(ctx, padding, y, cardW, matrixSectionH, 20);
      ctx.fillStyle = '#0c1829';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = `700 16px ${fontSans}`;
      ctx.fillText('Matriks Produksi (Tipe Jersey & Varian × Ukuran)', padding + 24, y + 34);

      const tblX = padding + 20;
      const tblW = cardW - 40;
      const typeColW = 310;
      const subColW = 96;
      const sizeColW = (tblW - typeColW - subColW) / Math.max(1, sizeCols.length);
      let ty = y + 56;

      // Matrix header row
      ctx.fillStyle = '#08111e';
      ctx.fillRect(tblX, ty, tblW, 42);
      ctx.fillStyle = '#94a3b8';
      ctx.font = `700 12px ${fontSans}`;
      ctx.fillText('TIPE JERSEY & VARIAN', tblX + 14, ty + 26);
      ctx.textAlign = 'center';
      ctx.font = `700 12px ${fontMono}`;
      sizeCols.forEach((s, i) => {
        ctx.fillText(s, tblX + typeColW + i * sizeColW + sizeColW / 2, ty + 26);
      });
      ctx.fillStyle = '#22d3ee';
      ctx.fillText('TOTAL', tblX + tblW - subColW / 2, ty + 26);
      ctx.textAlign = 'left';
      ty += 42;

      if (matrixRows.length === 0) {
        ctx.fillStyle = '#64748b';
        ctx.font = `500 13px ${fontSans}`;
        ctx.textAlign = 'center';
        ctx.fillText('Belum ada data pesanan jersey pada filter status ini.', tblX + tblW / 2, ty + 28);
        ctx.textAlign = 'left';
        ty += matrixRowH;
      } else {
        matrixRows.forEach((row, rIdx) => {
          if (rIdx % 2 === 1) {
            ctx.fillStyle = 'rgba(255,255,255,0.03)';
            ctx.fillRect(tblX, ty, tblW, matrixRowH);
          }
          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.beginPath();
          ctx.moveTo(tblX, ty + matrixRowH);
          ctx.lineTo(tblX + tblW, ty + matrixRowH);
          ctx.stroke();

          const typeLabel = getLatberRuleLabel(rules, 'jersey_type', row.jersey_type);
          ctx.fillStyle = '#ffffff';
          ctx.font = `700 13px ${fontSans}`;
          ctx.fillText(typeLabel, tblX + 14, ty + 27);

          if (row.jersey_variant) {
            const nameW = ctx.measureText(typeLabel).width;
            const vc = getVariantCanvasColor(row.jersey_variant);
            const vLabel = row.jersey_variant.toUpperCase();
            ctx.font = `700 11px ${fontMono}`;
            const pillW = ctx.measureText(vLabel).width + 18;
            const pillX = tblX + 14 + nameW + 10;
            const pillY = ty + 11;
            drawRoundedRect(ctx, pillX, pillY, pillW, 22, 6);
            ctx.fillStyle = vc.bg;
            ctx.fill();
            ctx.fillStyle = vc.text;
            ctx.fillText(vLabel, pillX + 9, pillY + 15);
          }

          ctx.textAlign = 'center';
          ctx.font = `700 14px ${fontMono}`;
          sizeCols.forEach((s, i) => {
            const count = row.counts[s] || 0;
            ctx.fillStyle = count > 0 ? '#ffffff' : '#334155';
            ctx.fillText(String(count), tblX + typeColW + i * sizeColW + sizeColW / 2, ty + 27);
          });
          ctx.fillStyle = '#67e8f9';
          ctx.fillText(String(row.total), tblX + tblW - subColW / 2, ty + 27);
          ctx.textAlign = 'left';
          ty += matrixRowH;
        });
      }

      // Matrix footer TOTAL row
      ctx.fillStyle = 'rgba(6, 182, 212, 0.12)';
      ctx.fillRect(tblX, ty, tblW, 46);
      ctx.fillStyle = '#67e8f9';
      ctx.font = `800 13px ${fontSans}`;
      ctx.fillText('TOTAL PER UKURAN', tblX + 14, ty + 28);
      ctx.textAlign = 'center';
      ctx.font = `800 15px ${fontMono}`;
      sizeCols.forEach((s, i) => {
        const count = sizeTotals[s] || 0;
        ctx.fillStyle = count > 0 ? '#ffffff' : '#475569';
        ctx.fillText(String(count), tblX + typeColW + i * sizeColW + sizeColW / 2, ty + 29);
      });
      ctx.fillStyle = '#e9c176';
      ctx.fillText(String(grandTotal), tblX + tblW - subColW / 2, ty + 29);
      ctx.textAlign = 'left';

      y += matrixSectionH + 24;

      // Summary Row (Per Tipe/Varian & Per Ukuran)
      const halfW = (cardW - 18) / 2;
      drawRoundedRect(ctx, padding, y, halfW, summarySectionH, 16);
      ctx.fillStyle = '#0c1829';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.stroke();

      ctx.fillStyle = '#e9c176';
      ctx.font = `700 12px ${fontSans}`;
      ctx.fillText('RINGKASAN PER TIPE / VARIAN', padding + 20, y + 28);
      const varSummaryText =
        matrixRows.length > 0
          ? matrixRows
              .map(
                (r) =>
                  `${getLatberRuleLabel(rules, 'jersey_type', r.jersey_type)}${
                    r.jersey_variant ? ` ${r.jersey_variant.toUpperCase()}` : ''
                  }: ${r.total}`
              )
              .join('   •   ')
          : '-';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `600 13px ${fontMono}`;
      // Word-wrap summary up to 3 lines
      const wrapDraw = (text: string, x: number, startY: number, maxW: number, lineH: number, maxLines: number) => {
        const words = text.split(' ');
        let line = '';
        let ly = startY;
        let lineCount = 1;
        for (let i = 0; i < words.length; i += 1) {
          const test = line ? `${line} ${words[i]}` : words[i];
          if (ctx.measureText(test).width > maxW && line) {
            if (lineCount >= maxLines) {
              ctx.fillText(truncateText(ctx, `${line} ...`, maxW), x, ly);
              return;
            }
            ctx.fillText(line, x, ly);
            line = words[i];
            ly += lineH;
            lineCount += 1;
          } else {
            line = test;
          }
        }
        if (line) ctx.fillText(line, x, ly);
      };
      wrapDraw(varSummaryText, padding + 20, y + 58, halfW - 40, 22, 3);

      const rightX = padding + halfW + 18;
      drawRoundedRect(ctx, rightX, y, halfW, summarySectionH, 16);
      ctx.fillStyle = '#0c1829';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.stroke();

      ctx.fillStyle = '#67e8f9';
      ctx.font = `700 12px ${fontSans}`;
      ctx.fillText('RINGKASAN PER UKURAN', rightX + 20, y + 28);
      const activeSizesSummary = sizeCols
        .filter((s) => (sizeTotals[s] || 0) > 0)
        .map((s) => `${s}: ${sizeTotals[s]}`)
        .join('   •   ');
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `600 13px ${fontMono}`;
      wrapDraw(activeSizesSummary || '-', rightX + 20, y + 58, halfW - 40, 22, 3);

      y += summarySectionH + 24;

      // Participant List Section (opsional)
      if (includeParticipantsInExport) {
        drawRoundedRect(ctx, padding, y, cardW, listSectionH, 20);
        ctx.fillStyle = '#0c1829';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = `700 16px ${fontSans}`;
        ctx.fillText(
          `Daftar Peserta Pemesan Jersey (${filteredList.length} pcs)`,
          padding + 24,
          y + 34
        );

        let ly = y + 56;
        const cNo = tblX + 12;
        const cBib = tblX + 52;
        const cNama = tblX + 150;
        const cOrder = tblX + 368;
        const cType = tblX + 524;
        const cVar = tblX + 670;
        const cSize = tblX + 800;
        const cStatus = tblX + tblW - 132;

        ctx.fillStyle = '#08111e';
        ctx.fillRect(tblX, ly, tblW, 38);
        ctx.fillStyle = '#94a3b8';
        ctx.font = `700 11px ${fontSans}`;
        ctx.fillText('NO', cNo, ly + 23);
        ctx.fillText('NO. BIB', cBib, ly + 23);
        ctx.fillText('NAMA LENGKAP', cNama, ly + 23);
        ctx.fillText('ORDER ID', cOrder, ly + 23);
        ctx.fillText('TIPE JERSEY', cType, ly + 23);
        ctx.fillText('VARIAN', cVar, ly + 23);
        ctx.fillText('SIZE', cSize, ly + 23);
        ctx.fillText('STATUS', cStatus, ly + 23);
        ly += 38;

        if (listToDraw.length === 0) {
          ctx.fillStyle = '#64748b';
          ctx.font = `500 12px ${fontSans}`;
          ctx.textAlign = 'center';
          ctx.fillText('Tidak ada peserta pemesan jersey pada filter saat ini.', tblX + tblW / 2, ly + 22);
          ctx.textAlign = 'left';
        } else {
          listToDraw.forEach((r, idx) => {
            if (idx % 2 === 1) {
              ctx.fillStyle = 'rgba(255,255,255,0.025)';
              ctx.fillRect(tblX, ly, tblW, listRowH);
            }
            ctx.strokeStyle = 'rgba(255,255,255,0.05)';
            ctx.beginPath();
            ctx.moveTo(tblX, ly + listRowH);
            ctx.lineTo(tblX + tblW, ly + listRowH);
            ctx.stroke();

            ctx.fillStyle = '#64748b';
            ctx.font = `600 11px ${fontMono}`;
            ctx.fillText(String(idx + 1), cNo, ly + 22);

            ctx.fillStyle = r.no_bib ? '#6ee7b7' : '#475569';
            ctx.font = `700 11px ${fontMono}`;
            ctx.fillText(r.no_bib || '-', cBib, ly + 22);

            ctx.fillStyle = '#ffffff';
            ctx.font = `600 12px ${fontSans}`;
            ctx.fillText(truncateText(ctx, String(r.nama_lengkap || '-'), 208), cNama, ly + 22);

            ctx.fillStyle = '#e9c176';
            ctx.font = `500 11px ${fontMono}`;
            ctx.fillText(truncateText(ctx, String(r.order_id || '-'), 140), cOrder, ly + 22);

            ctx.fillStyle = '#cbd5e1';
            ctx.font = `500 11px ${fontSans}`;
            ctx.fillText(
              truncateText(ctx, getLatberRuleLabel(rules, 'jersey_type', r.jersey_type), 145),
              cType,
              ly + 22
            );

            if (r.jersey_variant) {
              const vc = getVariantCanvasColor(r.jersey_variant);
              const vText = truncateText(ctx, String(r.jersey_variant).toUpperCase(), 108);
              ctx.font = `700 10px ${fontMono}`;
              const pw = ctx.measureText(vText).width + 14;
              drawRoundedRect(ctx, cVar, ly + 7, pw, 20, 5);
              ctx.fillStyle = vc.bg;
              ctx.fill();
              ctx.fillStyle = vc.text;
              ctx.fillText(vText, cVar + 7, ly + 21);
            } else {
              ctx.fillStyle = '#475569';
              ctx.font = `500 11px ${fontMono}`;
              ctx.fillText('-', cVar, ly + 22);
            }

            ctx.fillStyle = '#ffffff';
            ctx.font = `800 12px ${fontMono}`;
            ctx.fillText(String(r.ukuran_jersey || '-').toUpperCase(), cSize, ly + 22);

            const st = String(r.payment_status || '-');
            ctx.fillStyle =
              st === 'paid' || st === 'free'
                ? '#6ee7b7'
                : st === 'waiting_verification'
                  ? '#fcd34d'
                  : '#94a3b8';
            ctx.font = `700 10px ${fontMono}`;
            ctx.fillText(truncateText(ctx, st, 108), cStatus, ly + 22);

            ly += listRowH;
          });
        }

        if (isTruncated) {
          ctx.fillStyle = '#fbbf24';
          ctx.font = `600 11px ${fontSans}`;
          ctx.fillText(
            `Catatan: Menampilkan ${maxExportRows} dari ${filteredList.length} baris agar ukuran gambar tetap aman dibuka di semua perangkat.`,
            tblX + 10,
            ly + 22
          );
        }

        y += listSectionH + 24;
      }

      // Footer
      ctx.fillStyle = '#64748b';
      ctx.font = `600 11px ${fontSans}`;
      ctx.textAlign = 'center';
      ctx.fillText(
        `Jiwandana Event Organizer  •  /latber/${event.slug}  •  Rekap Produksi Jersey`,
        baseWidth / 2,
        y + 22
      );
      ctx.textAlign = 'left';

      const blob: Blob | null = await new Promise((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (!blob) throw new Error('Gagal membuat file PNG.');

      const safeSlug = (event.slug || 'latber').replace(/[^a-z0-9-]+/gi, '-');
      const filename = `rekap-jersey-${safeSlug}-${scope}.png`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);

      showToast('success', `Gambar rekap jersey (${filename}) berhasil diunduh.`);
    } catch (err: any) {
      showToast('error', err.message || 'Gagal mengekspor gambar rekap jersey.');
    } finally {
      setExporting(false);
    }
  };

  const quotaJersey = event.quota_jersey !== null && event.quota_jersey !== undefined ? Number(event.quota_jersey) : null;
  const activeTotalJersey = paidJerseyCount + pendingJerseyCount;
  const remainingJersey = quotaJersey !== null ? Math.max(0, quotaJersey - activeTotalJersey) : null;

  return (
    <div className="space-y-5 text-xs">
      {/* KPI Ringkas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-2xl bg-[#0c1829] border border-cyan-500/25 p-4 space-y-1">
          <span className="text-[11px] font-semibold text-slate-400">Jersey Lunas / Gratis</span>
          <div className="text-2xl font-black font-mono text-cyan-300">{paidJerseyCount} pcs</div>
          <span className="text-[10px] text-slate-400">Siap masuk rekap produksi</span>
        </div>
        <div className="rounded-2xl bg-[#0c1829] border border-amber-500/25 p-4 space-y-1">
          <span className="text-[11px] font-semibold text-slate-400">Menunggu Bayar / Verifikasi</span>
          <div className="text-2xl font-black font-mono text-amber-300">{pendingJerseyCount} pcs</div>
          <span className="text-[10px] text-slate-400">Potensi tambahan PO jersey</span>
        </div>
        <div className="rounded-2xl bg-[#0c1829] border border-white/10 p-4 space-y-1">
          <span className="text-[11px] font-semibold text-slate-400">Sisa Kuota PO Jersey</span>
          <div className="text-2xl font-black font-mono text-white">
            {remainingJersey !== null ? `${remainingJersey} pcs` : 'Tanpa Batas'}
          </div>
          <span className="text-[10px] text-slate-400">
            {quotaJersey !== null ? `${activeTotalJersey} / ${quotaJersey} kuota terpakai` : 'Kuota tidak dibatasi'}
          </span>
        </div>
      </div>

      {/* Bar Kontrol Scope & Export Gambar */}
      <div className="rounded-2xl bg-[#0c1829] border border-white/10 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex p-1 rounded-xl bg-black/40 border border-white/10">
            <button
              type="button"
              onClick={() => setScope('paid_free')}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-all ${
                scope === 'paid_free'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Lunas / Gratis ({paidJerseyCount})
            </button>
            <button
              type="button"
              onClick={() => setScope('all_active')}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-all ${
                scope === 'all_active'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Semua Aktif ({activeTotalJersey})
            </button>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 cursor-pointer"
            title="Refresh data jersey"
          >
            <RefreshCw className={`w-4 h-4 ${loadingRegs ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeParticipantsInExport}
              onChange={(e) => setIncludeParticipantsInExport(e.target.checked)}
              className="w-3.5 h-3.5 accent-cyan-500"
            />
            <span>Sertakan daftar peserta di gambar</span>
          </label>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExportPng}
            className="px-4 py-2 rounded-xl bg-[#e9c176] hover:bg-[#f0cf8b] text-[#0d1c32] font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>{exporting ? 'Menyiapkan PNG...' : 'Export Gambar (PNG)'}</span>
          </button>
        </div>
      </div>

      {/* Matriks Produksi Konveksi (Tipe + Varian x Ukuran) */}
      <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="font-sans text-sm font-bold text-white flex items-center gap-2">
            <Shirt className="w-4 h-4 text-cyan-400" />
            <span>
              Matriks Produksi Konveksi — Detail Tipe &amp; Varian ({scope === 'paid_free' ? 'Lunas / Gratis' : 'Semua Aktif'})
            </span>
          </h3>
          <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-mono font-bold">
            Total: {grandTotal} pcs
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse">
            <thead>
              <tr className="bg-black/30 text-slate-400 text-[11px] uppercase">
                <th className="py-2.5 px-3 text-left">Tipe Jersey &amp; Varian</th>
                {sizeCols.map((s) => (
                  <th key={s} className="py-2.5 px-3 font-mono">{s}</th>
                ))}
                <th className="py-2.5 px-3 text-cyan-300">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono">
              {matrixRows.length === 0 ? (
                <tr>
                  <td colSpan={sizeCols.length + 2} className="py-8 text-center text-slate-500 font-sans">
                    Belum ada pesanan jersey pada filter status ini.
                  </td>
                </tr>
              ) : (
                matrixRows.map((row) => (
                  <tr key={row.key} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 px-3 text-left font-sans font-semibold text-white whitespace-nowrap">
                      <span>{getLatberRuleLabel(rules, 'jersey_type', row.jersey_type)}</span>
                      {row.jersey_variant ? (
                        <span
                          className={`ml-2 px-2 py-0.5 rounded-md border font-mono text-[10px] font-bold ${getVariantBadgeClass(
                            row.jersey_variant
                          )}`}
                        >
                          {row.jersey_variant.toUpperCase()}
                        </span>
                      ) : (
                        <span className="ml-2 text-[10px] text-slate-500 font-normal">(Standar)</span>
                      )}
                    </td>
                    {sizeCols.map((s) => {
                      const val = row.counts[s] || 0;
                      return (
                        <td
                          key={s}
                          className={`py-2.5 px-3 ${
                            val > 0 ? 'text-white font-bold' : 'text-slate-600'
                          }`}
                        >
                          {val}
                        </td>
                      );
                    })}
                    <td className="py-2.5 px-3 font-bold text-cyan-300">{row.total}</td>
                  </tr>
                ))
              )}
            </tbody>
            {matrixRows.length > 0 && (
              <tfoot>
                <tr className="bg-cyan-500/10 border-t border-cyan-500/30 font-mono">
                  <td className="py-2.5 px-3 text-left font-sans font-extrabold text-cyan-300 uppercase">
                    Total per Ukuran
                  </td>
                  {sizeCols.map((s) => {
                    const val = sizeTotals[s] || 0;
                    return (
                      <td
                        key={s}
                        className={`py-2.5 px-3 font-extrabold ${
                          val > 0 ? 'text-white' : 'text-slate-500'
                        }`}
                      >
                        {val}
                      </td>
                    );
                  })}
                  <td className="py-2.5 px-3 font-black text-[#e9c176]">{grandTotal}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Breakdown Visual per Varian & per Ukuran */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3">
          <h4 className="font-sans text-sm font-bold text-white">Distribusi per Tipe &amp; Varian</h4>
          {matrixRows.length === 0 ? (
            <p className="text-slate-500">Belum ada data.</p>
          ) : (
            <div className="space-y-2.5">
              {matrixRows.map((row) => {
                const pct = grandTotal > 0 ? Math.round((row.total / grandTotal) * 100) : 0;
                return (
                  <div key={row.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white truncate">
                        {getLatberRuleLabel(rules, 'jersey_type', row.jersey_type)}
                        {row.jersey_variant && (
                          <span
                            className={`ml-1.5 px-1.5 py-0.5 rounded border font-mono text-[10px] font-bold ${getVariantBadgeClass(
                              row.jersey_variant
                            )}`}
                          >
                            {row.jersey_variant.toUpperCase()}
                          </span>
                        )}
                      </span>
                      <span className="font-mono text-slate-300 shrink-0">
                        <strong className="text-white">{row.total}</strong> pcs ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-cyan-400 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3">
          <h4 className="font-sans text-sm font-bold text-white">Distribusi per Ukuran</h4>
          {grandTotal === 0 ? (
            <p className="text-slate-500">Belum ada data.</p>
          ) : (
            <div className="space-y-2.5">
              {sizeCols
                .filter((s) => (sizeTotals[s] || 0) > 0)
                .map((s) => {
                  const count = sizeTotals[s] || 0;
                  const pct = grandTotal > 0 ? Math.round((count / grandTotal) * 100) : 0;
                  return (
                    <div key={s} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-white">{s}</span>
                        <span className="font-mono text-slate-300">
                          <strong className="text-white">{count}</strong> pcs ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#e9c176] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      </div>

      {/* Daftar Detail Peserta Pemesan Jersey */}
      <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="font-sans text-sm font-bold text-white">
            Daftar Peserta Pemesan Jersey ({filteredList.length} pcs)
          </h3>
          <span className="text-[11px] text-slate-400">
            Filter ini juga otomatis berlaku saat Export Gambar (PNG).
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari Nama, No. BIB, Order ID, atau Varian..."
            className="flex-1 min-w-[200px] px-3.5 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none focus:border-cyan-400"
          />
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
          >
            <option value="all">Semua Tipe</option>
            {typeOptions.map((t) => (
              <option key={t} value={t}>
                {getLatberRuleLabel(rules, 'jersey_type', t)}
              </option>
            ))}
          </select>
          <select
            value={filterVariant}
            onChange={(e) => setFilterVariant(e.target.value)}
            className="px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
          >
            <option value="all">Semua Varian</option>
            {variantOptions.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
            <option value="__NONE__">Tanpa Varian</option>
          </select>
          <select
            value={filterSize}
            onChange={(e) => setFilterSize(e.target.value)}
            className="px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none font-mono"
          >
            <option value="all">Semua Ukuran</option>
            {sizeCols.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="bg-black/30 text-slate-400 uppercase border-b border-white/10">
                <th className="py-2 px-3">No. BIB</th>
                <th className="py-2 px-3">Nama</th>
                <th className="py-2 px-3">Order ID</th>
                <th className="py-2 px-3">Paket</th>
                <th className="py-2 px-3">Tipe Jersey</th>
                <th className="py-2 px-3">Varian</th>
                <th className="py-2 px-3 text-center">Ukuran</th>
                <th className="py-2 px-3">WhatsApp</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {paginatedList.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    Tidak ada peserta pemesan jersey yang sesuai filter.
                  </td>
                </tr>
              ) : (
                paginatedList.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.02]">
                    <td className="py-2 px-3 font-mono whitespace-nowrap">
                      {r.no_bib ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold">
                          {r.no_bib}
                        </span>
                      ) : (
                        <span className="text-slate-500">-</span>
                      )}
                    </td>
                    <td className="py-2 px-3 font-semibold text-white whitespace-nowrap">
                      {r.nama_lengkap}
                    </td>
                    <td className="py-2 px-3 font-mono text-[#e9c176] whitespace-nowrap">
                      {r.order_id}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${regTypeBadge(
                          r.registrasi_type
                        )}`}
                      >
                        {getLatberRuleLabel(rules, 'registration', r.registrasi_type)}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-200 whitespace-nowrap">
                      {getLatberRuleLabel(rules, 'jersey_type', r.jersey_type)}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {r.jersey_variant ? (
                        <span
                          className={`px-2 py-0.5 rounded border font-mono text-[10px] font-bold ${getVariantBadgeClass(
                            r.jersey_variant
                          )}`}
                        >
                          {String(r.jersey_variant).toUpperCase()}
                        </span>
                      ) : (
                        <span className="text-slate-500">-</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-center font-mono font-bold text-white whitespace-nowrap">
                      {String(r.ukuran_jersey || '-').toUpperCase()}
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-300 whitespace-nowrap">
                      {r.no_whatsapp}
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge(r.payment_status)}`}>
                        {r.payment_status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalItems > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-white/10">
            <div className="flex items-center gap-3 text-slate-400">
              <span>
                Menampilkan <strong className="text-white font-mono">{startIdx + 1}–{endIdx}</strong> dari{' '}
                <strong className="text-white font-mono">{totalItems}</strong> pcs
              </span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value) || 25)}
                className="px-2 py-1 rounded-lg bg-black/40 border border-white/15 text-white font-mono outline-none"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 disabled:opacity-35 cursor-pointer"
                aria-label="Halaman sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2.5 font-mono text-slate-300">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 disabled:opacity-35 cursor-pointer"
                aria-label="Halaman berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
