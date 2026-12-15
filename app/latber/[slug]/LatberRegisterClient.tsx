'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  Calendar,
  MapPin,
  Users,
  User,
  Shirt,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  ArrowLeft,
  Download,
  Upload,
  ExternalLink,
  FileSpreadsheet,
} from 'lucide-react';
import {
  DEFAULT_LATBER_EXTRA_XL_FEE,
  LATBER_BULK_MIN_PARTICIPANTS,
  LATBER_MAX_XL_SIZE,
  type LatberEventRecord,
  type LatberPricingRule,
  type LatberRegistrationType,
  type LatberJerseySize,
  type LatberJerseyType,
  calculateLatberItemPrice,
  calculateLatberOrderTotals,
  formatFeeBadge,
  formatRupiah,
  getLatberCustomExtraXlUnitFee,
  getLatberRuleLabel,
  isValidWhatsapp,
  normalizeBannerBgColor,
  normalizeBannerFit,
  parseLatberJerseySizeInput,
  registrasiIncludesJersey,
  registrasiIncludesLatber,
} from '@/lib/latberPricing';
import {
  type LatberBulkParticipantRow,
  downloadLatberExcelTemplate,
  parseAndValidateLatberExcel,
} from '@/lib/latberExcelTemplate';
import LatberPaymentPanel, { type LatberPaymentViewData } from '@/components/latber/LatberPaymentPanel';
import LatberPromoFooter from '@/components/latber/LatberPromoFooter';

interface QuotaInfo {
  used_latber: number;
  used_jersey: number;
  remaining_latber: number | null;
  remaining_jersey: number | null;
  latber_full: boolean;
  jersey_full: boolean;
}

export default function LatberRegisterClient({ slug }: { slug: string }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const orderParam = searchParams.get('order_id');

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [event, setEvent] = useState<LatberEventRecord | null>(null);
  const [rules, setRules] = useState<LatberPricingRule[]>([]);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [regOpenState, setRegOpenState] = useState<{ isOpen: boolean; reason?: string }>({ isOpen: true });

  // Active payment screen (post-submit)
  const [activePayment, setActivePayment] = useState<LatberPaymentViewData | null>(null);

  // Registration mode
  const [mode, setMode] = useState<'individu' | 'bulk'>('individu');

  // Individu form state
  const [namaLengkap, setNamaLengkap] = useState('');
  const [jenisKelamin, setJenisKelamin] = useState<'Laki-laki' | 'Perempuan' | ''>('');
  const [alamat, setAlamat] = useState('');
  const [noWhatsapp, setNoWhatsapp] = useState('');
  const [registrasiType, setRegistrasiType] = useState<LatberRegistrationType | ''>('');
  const [ukuranJersey, setUkuranJersey] = useState<LatberJerseySize | null>(null);
  const [customJerseySize, setCustomJerseySize] = useState('');
  const [jerseyType, setJerseyType] = useState<LatberJerseyType | null>(null);

  // Touched / submit-attempt validation state (validate after interaction)
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submittedAttempt, setSubmittedAttempt] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);

  // Bulk Excel form state
  const [picName, setPicName] = useState('');
  const [communityName, setCommunityName] = useState('');
  const [picWhatsapp, setPicWhatsapp] = useState('');
  const [bulkRows, setBulkRows] = useState<LatberBulkParticipantRow[]>([]);
  const [bulkFileName, setBulkFileName] = useState<string>('');
  const [bulkParseErr, setBulkParseErr] = useState<string | null>(null);
  const [bulkSubmitting, setBulkSubmitting] = useState(false);

  const loadPaymentStatus = useCallback(async (orderId: string) => {
    const res = await fetch(`/api/latber/payment-status?order_id=${encodeURIComponent(orderId)}`, {
      cache: 'no-store',
    });
    const json = await res.json();
    if (res.ok && json.success && json.data) {
      setActivePayment({
        order_id: json.data.payment.order_id,
        payment: json.data.payment,
        participants: json.data.participants || [],
        event: json.data.event,
      });
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/latber/${encodeURIComponent(slug)}`, { cache: 'no-store' });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.message || 'Event Latber tidak ditemukan.');
        }
        setEvent(json.data.event);
        setRules(json.data.rules || []);
        setQuota(json.data.quota || null);
        setRegOpenState(json.data.registration_status || { isOpen: true });

        // Pilih default registrasi pertama yang tersedia & tidak penuh
        const enabledRegs = (json.data.rules || []).filter(
          (r: LatberPricingRule) => r.rule_type === 'registration' && r.is_enabled
        );
        const q = json.data.quota as QuotaInfo;
        const firstAvailable = enabledRegs.find((r: LatberPricingRule) => {
          const rt = r.item_key as LatberRegistrationType;
          if (registrasiIncludesLatber(rt) && q?.latber_full) return false;
          if (registrasiIncludesJersey(rt) && q?.jersey_full) return false;
          return true;
        });
        if (firstAvailable) {
          setRegistrasiType(firstAvailable.item_key as LatberRegistrationType);
        }

        if (orderParam) {
          await loadPaymentStatus(orderParam);
        }
      } catch (err: any) {
        setErrorMsg(err.message || 'Gagal memuat halaman Latber.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [slug, orderParam, loadPaymentStatus]);

  // Derived rules
  const regRules = useMemo(() => rules.filter((r) => r.rule_type === 'registration' && r.is_enabled), [rules]);
  const typeRules = useMemo(() => rules.filter((r) => r.rule_type === 'jersey_type' && r.is_enabled), [rules]);
  const sizeRules = useMemo(() => {
    const dbSizes = rules.filter(
      (r) => r.rule_type === 'jersey_size' && r.is_enabled && r.item_key !== 'XXL'
    );
    const hasCustomRule = rules.some((r) => r.rule_type === 'jersey_size' && r.item_key === 'CUSTOM');
    if (!hasCustomRule) {
      return [
        ...dbSizes,
        {
          rule_type: 'jersey_size' as const,
          item_key: 'CUSTOM',
          label: `Custom (XXL-${LATBER_MAX_XL_SIZE}XL)`,
          amount: DEFAULT_LATBER_EXTRA_XL_FEE,
          is_enabled: true,
          sort_order: 6,
        },
      ];
    }
    return dbSizes;
  }, [rules]);

  const customExtraUnitFee = useMemo(() => getLatberCustomExtraXlUnitFee(rules), [rules]);
  const parsedCustomSize = useMemo(
    () => (ukuranJersey === 'CUSTOM' ? parseLatberJerseySizeInput('CUSTOM', customJerseySize) : null),
    [ukuranJersey, customJerseySize]
  );

  const showJerseySection =
    registrasiType === 'jersey_only' || registrasiType === 'latber_jersey';

  // Reactive handler saat user berganti pilihan Registrasi
  const handleSelectRegistrasi = (nextType: LatberRegistrationType) => {
    setRegistrasiType(nextType);
    setSubmitErr(null);

    if (nextType === 'latber') {
      // Reaktif: sembunyikan & reset state jersey + hapus error validasi terkait jersey
      setUkuranJersey(null);
      setCustomJerseySize('');
      setJerseyType(null);
      setTouched((prev) => {
        const next = { ...prev };
        delete next.ukuran_jersey;
        delete next.custom_jersey_size;
        delete next.jersey_type;
        return next;
      });
    } else {
      // Jika sebelumnya belum memilih jersey, arahkan default ke opsi aktif pertama
      if (!jerseyType && typeRules.length > 0) {
        setJerseyType(typeRules[0].item_key as LatberJerseyType);
      }
    }
  };

  // Live pricing individu
  const individuCalc = useMemo(() => {
    if (!registrasiType || !event) return null;
    const item = calculateLatberItemPrice(rules, {
      registrasi_type: registrasiType,
      ukuran_jersey: showJerseySection ? ukuranJersey : null,
      custom_jersey_size: showJerseySection && ukuranJersey === 'CUSTOM' ? customJerseySize : null,
      jersey_type: showJerseySection ? jerseyType : null,
    });
    const order = calculateLatberOrderTotals({
      mode: 'individu',
      eventPaymentMode: event.payment_mode,
      eventAdminFee: event.admin_fee,
      itemsTotal: item.total_amount,
    });
    return { item, order };
  }, [rules, registrasiType, showJerseySection, ukuranJersey, customJerseySize, jerseyType, event]);

  // Field-level errors (ditampilkan setelah blur/interaksi atau percobaan submit)
  const fieldErrors = useMemo(() => {
    const errs: Record<string, string> = {};
    if (namaLengkap.trim().length < 2) errs.nama_lengkap = 'Masukkan nama lengkap minimal 2 karakter.';
    if (!jenisKelamin) errs.jenis_kelamin = 'Pilih jenis kelamin.';
    if (alamat.trim().length < 5) errs.alamat = 'Masukkan alamat lengkap minimal 5 karakter.';
    if (!isValidWhatsapp(noWhatsapp)) errs.no_whatsapp = 'Masukkan nomor WhatsApp valid (contoh: 081234567890).';
    if (!registrasiType) errs.registrasi_type = 'Pilih salah satu paket registrasi.';
    if (showJerseySection) {
      if (!jerseyType) errs.jersey_type = 'Pilih tipe jersey terlebih dahulu.';
      if (!ukuranJersey) {
        errs.ukuran_jersey = 'Pilih ukuran jersey terlebih dahulu.';
      } else if (ukuranJersey === 'CUSTOM') {
        const parsed = parseLatberJerseySizeInput('CUSTOM', customJerseySize);
        if (parsed.error) errs.custom_jersey_size = parsed.error;
      }
    }
    return errs;
  }, [namaLengkap, jenisKelamin, alamat, noWhatsapp, registrasiType, showJerseySection, jerseyType, ukuranJersey, customJerseySize]);

  const showErr = (field: string) =>
    (submittedAttempt || touched[field]) && Boolean(fieldErrors[field]);

  const markTouched = (field: string) =>
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));

  const handleSubmitIndividu = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedAttempt(true);
    setSubmitErr(null);

    if (Object.keys(fieldErrors).length > 0) {
      setSubmitErr('Mohon lengkapi seluruh kolom yang ditandai.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/latber/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug,
          nama_lengkap: namaLengkap.trim(),
          jenis_kelamin: jenisKelamin,
          alamat: alamat.trim(),
          no_whatsapp: noWhatsapp.trim(),
          registrasi_type: registrasiType,
          // Sanitasi eksplisit di client juga
          ukuran_jersey: registrasiType === 'latber' ? null : ukuranJersey,
          custom_jersey_size:
            registrasiType === 'latber' || ukuranJersey !== 'CUSTOM' ? null : customJerseySize.trim(),
          jersey_type: registrasiType === 'latber' ? null : jerseyType,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal menyimpan pendaftaran.');
      }

      setActivePayment({
        order_id: json.data.order_id,
        payment: json.data.payment,
        participants: json.data.participants || [],
        event: json.data.event,
      });
      router.replace(`/latber/${encodeURIComponent(slug)}?order_id=${encodeURIComponent(json.data.order_id)}`);
    } catch (err: any) {
      setSubmitErr(err.message || 'Gagal mengirim pendaftaran.');
    } finally {
      setSubmitting(false);
    }
  };

  // Bulk Excel handlers
  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkParseErr(null);
    setSubmitErr(null);
    setBulkFileName(file.name);
    try {
      const parsed = await parseAndValidateLatberExcel(file, rules);
      setBulkRows(parsed.participants);
      if (parsed.participants.length === 0) {
        setBulkParseErr('File Excel tidak berisi baris peserta (selain contoh).');
      }
    } catch (err: any) {
      setBulkRows([]);
      setBulkParseErr(err.message || 'Gagal membaca file Excel. Pastikan format .xlsx / .xls.');
    }
  };

  const bulkSummary = useMemo(() => {
    const validRows = bulkRows.filter((r) => r.isValid);
    const invalidRows = bulkRows.filter((r) => !r.isValid);
    const neededLatber = validRows.filter(
      (r) => r.registrasi_type === 'latber' || r.registrasi_type === 'latber_jersey'
    ).length;
    const neededJersey = validRows.filter(
      (r) => r.registrasi_type === 'jersey_only' || r.registrasi_type === 'latber_jersey'
    ).length;
    const subtotal = validRows.reduce((sum, r) => sum + r.total_amount, 0);
    const order = calculateLatberOrderTotals({
      mode: 'bulk',
      eventPaymentMode: event?.payment_mode || 'manual_transfer',
      eventAdminFee: 0,
      itemsTotal: subtotal,
    });
    const quotaLatberExceeded =
      quota?.remaining_latber !== null && quota?.remaining_latber !== undefined
        ? neededLatber > quota.remaining_latber
        : false;
    const quotaJerseyExceeded =
      quota?.remaining_jersey !== null && quota?.remaining_jersey !== undefined
        ? neededJersey > quota.remaining_jersey
        : false;

    return {
      validRows,
      invalidRows,
      neededLatber,
      neededJersey,
      order,
      quotaLatberExceeded,
      quotaJerseyExceeded,
      canSubmit:
        validRows.length >= LATBER_BULK_MIN_PARTICIPANTS &&
        invalidRows.length === 0 &&
        !quotaLatberExceeded &&
        !quotaJerseyExceeded,
    };
  }, [bulkRows, event, quota]);

  const handleSubmitBulk = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitErr(null);

    if (picName.trim().length < 2) {
      setSubmitErr('Nama PIC wajib diisi.');
      return;
    }
    if (communityName.trim().length < 2) {
      setSubmitErr('Nama komunitas / rombongan wajib diisi.');
      return;
    }
    if (!isValidWhatsapp(picWhatsapp)) {
      setSubmitErr('Nomor WhatsApp PIC tidak valid.');
      return;
    }
    if (!bulkSummary.canSubmit) {
      setSubmitErr(
        `Pastikan file Excel berisi minimal ${LATBER_BULK_MIN_PARTICIPANTS} peserta valid tanpa baris error dan tidak melebihi sisa kuota.`
      );
      return;
    }

    setBulkSubmitting(true);
    try {
      const res = await fetch('/api/latber/register-bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug,
          pic_name: picName.trim(),
          community_name: communityName.trim(),
          pic_whatsapp: picWhatsapp.trim(),
          participants: bulkSummary.validRows.map((r) => ({
            nama_lengkap: r.nama_lengkap,
            jenis_kelamin: r.jenis_kelamin,
            alamat: r.alamat,
            no_whatsapp: r.no_whatsapp,
            registrasi_type: r.registrasi_type,
            ukuran_jersey: r.registrasi_type === 'latber' ? null : r.ukuran_jersey,
            jersey_type: r.registrasi_type === 'latber' ? null : r.jersey_type,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal menyimpan pendaftaran komunitas.');
      }

      setActivePayment({
        order_id: json.data.order_id,
        payment: json.data.payment,
        participants: json.data.participants || [],
        event: json.data.event,
      });
      router.replace(`/latber/${encodeURIComponent(slug)}?order_id=${encodeURIComponent(json.data.order_id)}`);
    } catch (err: any) {
      setSubmitErr(err.message || 'Gagal mengirim pendaftaran komunitas.');
    } finally {
      setBulkSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f8f8f8] pt-16 flex items-start justify-center p-6 text-slate-600">
        <div className="flex items-center gap-2.5 text-sm font-semibold">
          <RefreshCw className="w-5 h-5 text-[#C9A227] animate-spin" />
          <span>Memuat Detail Latber...</span>
        </div>
      </div>
    );
  }

  if (errorMsg || !event) {
    return (
      <div className="min-h-screen bg-[#f8f8f8] pt-16 px-4 pb-20">
        <div className="max-w-lg mx-auto bg-white border-2 border-rose-200 rounded-3xl p-8 text-center space-y-4 shadow-lg">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <h1 className="font-sans text-xl font-bold text-slate-900">Event Tidak Ditemukan</h1>
          <p className="text-xs text-slate-600">{errorMsg || 'Event Latber tidak tersedia.'}</p>
          <Link
            href="/latber"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0d1c32] text-[#ffd56b] text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Daftar Latber</span>
          </Link>
        </div>
      </div>
    );
  }

  const detailBgUrl = event.detail_bg_url?.trim() || '';
  const hasDetailBg = Boolean(detailBgUrl);

  return (
    <div
      className={`relative min-h-screen font-sans overflow-hidden pt-8 sm:pt-12 pb-28 sm:pb-20 px-4 sm:px-6 ${
        hasDetailBg ? 'bg-[#0d1c32] text-slate-900' : 'bg-[#f8f8f8] text-slate-900'
      }`}
    >
      {hasDetailBg && (
        <>
          <img
            src={detailBgUrl}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0d1c32]/75 via-[#0d1c32]/50 to-[#06111e]/80 pointer-events-none" />
        </>
      )}

      <div className="relative z-10 max-w-5xl mx-auto space-y-6">
        {/* Back link */}
        <Link
          href="/latber"
          className={`inline-flex items-center gap-1.5 text-xs font-bold transition-colors ${
            hasDetailBg
              ? 'text-slate-100 hover:text-[#ffd56b] drop-shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Semua Event Latber</span>
        </Link>

        {/* Event Header / Banner */}
        <div
          className={
            hasDetailBg
              ? 'text-white text-center py-6 sm:py-10 px-2 sm:px-6 space-y-5'
              : 'rounded-3xl bg-gradient-to-br from-[#0d1c32] via-[#132946] to-[#0a1526] text-white text-center overflow-hidden shadow-xl'
          }
        >
          {event.banner_url && (() => {
            if (hasDetailBg) {
              return (
                <div className="flex items-center justify-center">
                  <img
                    src={event.banner_url}
                    alt={event.title}
                    className="mx-auto max-h-44 sm:max-h-56 w-auto max-w-full object-contain drop-shadow-xl"
                  />
                </div>
              );
            }
            const bgColor = normalizeBannerBgColor(event.banner_bg_color);
            const fit = normalizeBannerFit(event.banner_fit);
            return (
              <div
                className={`w-full h-48 sm:h-60 overflow-hidden ${fit === 'contain' ? 'flex items-center justify-center p-6 sm:p-8' : ''
                  }`}
                style={{ backgroundColor: bgColor }}
              >
                <img
                  src={event.banner_url}
                  alt={event.title}
                  className={
                    fit === 'contain'
                      ? 'max-w-full max-h-full object-contain'
                      : 'w-full h-full object-cover'
                  }
                />
              </div>
            );
          })()}
          <div className={hasDetailBg ? 'space-y-3' : 'p-6 sm:p-8 space-y-3'}>
            {/* <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-0.5 rounded-full bg-[#C9A227]/20 border border-[#C9A227]/40 text-[#ffd56b] text-[10px] font-extrabold uppercase tracking-widest">
                Latber Series
              </span>
              <span
                className={`px-3 py-0.5 rounded-full text-[10px] font-bold border ${
                  regOpenState.isOpen
                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                    : 'bg-rose-500/20 text-rose-200 border-rose-400/30'
                }`}
              >
                {regOpenState.isOpen ? 'Pendaftaran Dibuka' : regOpenState.reason || 'Ditutup'}
              </span>
            </div> */}
            <h1
              className={
                event.banner_url
                  ? 'sr-only'
                  : 'font-sans text-2xl sm:text-4xl font-black tracking-tight text-white drop-shadow-md'
              }
            >
              {event.title}
            </h1>
            {event.description && (
              <p
                className={`text-xs sm:text-sm max-w-3xl mx-auto leading-relaxed ${
                  hasDetailBg ? 'text-slate-100/90 drop-shadow-sm' : 'text-slate-300'
                }`}
              >
                {event.description}
              </p>
            )}
            <div
              className={`flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs pt-1 ${
                hasDetailBg ? 'text-slate-100 drop-shadow-sm' : 'text-slate-200'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#ffd56b]" />
                {event.event_date
                  ? new Date(event.event_date).toLocaleDateString('id-ID', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })
                  : 'Tanggal segera diumumkan'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#ffd56b]" />
                {event.location || 'Lokasi segera diumumkan'}
              </span>
              {quota?.remaining_latber !== null && quota?.remaining_latber !== undefined && (
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#ffd56b]" />
                  {quota.latber_full ? 'Kuota Latber Penuh' : `Sisa ${quota.remaining_latber} slot Latber`}
                </span>
              )}
              {quota?.remaining_jersey !== null && quota?.remaining_jersey !== undefined && (
                <span className="inline-flex items-center gap-1.5">
                  <Shirt className="w-4 h-4 text-[#ffd56b]" />
                  {quota.jersey_full ? 'Kuota Jersey Penuh' : `Sisa ${quota.remaining_jersey} pcs Jersey`}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Jika sedang menampilkan layar instruksi bayar & upload bukti transfer */}
        {activePayment ? (
          <LatberPaymentPanel
            data={activePayment}
            onRefreshStatus={loadPaymentStatus}
            onResetToNew={() => {
              setActivePayment(null);
              router.replace(`/latber/${encodeURIComponent(slug)}`);
            }}
          />
        ) : !regOpenState.isOpen ? (
          <div className="rounded-3xl bg-white border border-black/10 p-10 text-center space-y-2 shadow-sm">
            <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
            <h2 className="font-sans text-lg font-bold text-slate-900">Pendaftaran Tidak Tersedia</h2>
            <p className="text-xs text-slate-600">{regOpenState.reason}</p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Switcher Mode: Individu vs Komunitas / Bulk Excel */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-1.5 rounded-2xl bg-white border border-black/10 shadow-sm">
              <button
                type="button"
                onClick={() => {
                  setMode('individu');
                  setSubmitErr(null);
                }}
                className={`py-3 px-4 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${mode === 'individu'
                    ? 'bg-[#0d1c32] text-[#ffd56b] shadow-md'
                    : 'text-slate-600 hover:bg-slate-50'
                  }`}
              >
                <User className="w-4 h-4" />
                <span>Daftar Individu</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('bulk');
                  setSubmitErr(null);
                }}
                className={`py-3 px-4 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${mode === 'bulk'
                    ? 'bg-[#0d1c32] text-[#ffd56b] shadow-md'
                    : 'text-slate-600 hover:bg-slate-50'
                  }`}
              >
                <Users className="w-4 h-4" />
                <span>Komunitas / Bulk (Min. {LATBER_BULK_MIN_PARTICIPANTS} Org)</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 text-[10px] font-bold">
                  Fee Rp 0
                </span>
              </button>
            </div>

            {/* ================= MODE INDIVIDU (FORM REAKTIF) ================= */}
            {mode === 'individu' && (
              <form onSubmit={handleSubmitIndividu} noValidate className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white border border-black/10 rounded-3xl p-6 sm:p-7 space-y-6 shadow-md">
                  {/* 1. Data Diri */}
                  <div className="space-y-4">
                    <h2 className="font-sans text-base font-black text-slate-900 border-b border-black/5 pb-2">
                      1. Data Diri Peserta
                    </h2>

                    <div className="space-y-1">
                      <label htmlFor="lb-nama" className="text-xs font-bold text-slate-700 block">
                        Nama Lengkap *
                      </label>
                      <input
                        id="lb-nama"
                        type="text"
                        required
                        autoComplete="name"
                        value={namaLengkap}
                        onChange={(e) => setNamaLengkap(e.target.value)}
                        onBlur={() => markTouched('nama_lengkap')}
                        aria-invalid={showErr('nama_lengkap')}
                        aria-describedby={showErr('nama_lengkap') ? 'lb-nama-err' : undefined}
                        placeholder="Sesuai identitas diri"
                        className={`w-full px-4 py-2.5 rounded-xl border text-sm outline-none transition-all ${showErr('nama_lengkap')
                            ? 'border-rose-500 bg-rose-50/60'
                            : 'border-slate-300 focus:border-[#C9A227]'
                          }`}
                      />
                      {showErr('nama_lengkap') && (
                        <p id="lb-nama-err" className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>{fieldErrors.nama_lengkap}</span>
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-slate-700 block">Jenis Kelamin *</span>
                      <div className="grid grid-cols-2 gap-2.5">
                        {(['Laki-laki', 'Perempuan'] as const).map((g) => (
                          <button
                            key={g}
                            type="button"
                            onClick={() => {
                              setJenisKelamin(g);
                              markTouched('jenis_kelamin');
                            }}
                            className={`py-2.5 px-4 rounded-xl border text-xs font-bold transition-all cursor-pointer ${jenisKelamin === g
                                ? 'bg-[#0d1c32] text-[#ffd56b] border-[#C9A227]'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                      {showErr('jenis_kelamin') && (
                        <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>{fieldErrors.jenis_kelamin}</span>
                        </p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="lb-alamat" className="text-xs font-bold text-slate-700 block">
                        Alamat *
                      </label>
                      <span id="lb-alamat-hint" className="text-[11px] text-slate-500 block">
                        {showJerseySection
                          ? 'Digunakan sebagai alamat domisili / pengiriman jersey.'
                          : 'Alamat domisili peserta.'}
                      </span>
                      <textarea
                        id="lb-alamat"
                        rows={3}
                        required
                        autoComplete="street-address"
                        value={alamat}
                        onChange={(e) => setAlamat(e.target.value)}
                        onBlur={() => markTouched('alamat')}
                        aria-invalid={showErr('alamat')}
                        aria-describedby={showErr('alamat') ? 'lb-alamat-hint lb-alamat-err' : 'lb-alamat-hint'}
                        placeholder="Jalan, RT/RW, Desa/Kelurahan, Kecamatan, Kota"
                        className={`w-full px-4 py-2.5 rounded-xl border text-sm outline-none transition-all ${showErr('alamat')
                            ? 'border-rose-500 bg-rose-50/60'
                            : 'border-slate-300 focus:border-[#C9A227]'
                          }`}
                      />
                      {showErr('alamat') && (
                        <p id="lb-alamat-err" className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>{fieldErrors.alamat}</span>
                        </p>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label htmlFor="lb-wa" className="text-xs font-bold text-slate-700 block">
                        No. WhatsApp *
                      </label>
                      <span id="lb-wa-hint" className="text-[11px] text-slate-500 block">
                        Format: 08xxxxxxxxxx (aktif untuk konfirmasi pendaftaran)
                      </span>
                      <input
                        id="lb-wa"
                        type="tel"
                        required
                        autoComplete="tel"
                        value={noWhatsapp}
                        onChange={(e) => setNoWhatsapp(e.target.value)}
                        onBlur={() => markTouched('no_whatsapp')}
                        aria-invalid={showErr('no_whatsapp')}
                        aria-describedby={showErr('no_whatsapp') ? 'lb-wa-hint lb-wa-err' : 'lb-wa-hint'}
                        placeholder="081234567890"
                        className={`w-full px-4 py-2.5 rounded-xl border text-sm font-mono outline-none transition-all ${showErr('no_whatsapp')
                            ? 'border-rose-500 bg-rose-50/60'
                            : 'border-slate-300 focus:border-[#C9A227]'
                          }`}
                      />
                      {showErr('no_whatsapp') && (
                        <p id="lb-wa-err" className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>{fieldErrors.no_whatsapp}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* 2. Pilihan Registrasi (Reaktif!) */}
                  <div className="space-y-3 pt-4 border-t border-black/5">
                    <h2 className="font-sans text-base font-black text-slate-900">
                      2. Pilih Paket Registrasi *
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {regRules.map((rule) => {
                        const key = rule.item_key as LatberRegistrationType;
                        const latberBlocked = registrasiIncludesLatber(key) && Boolean(quota?.latber_full);
                        const jerseyBlocked = registrasiIncludesJersey(key) && Boolean(quota?.jersey_full);
                        const disabled = latberBlocked || jerseyBlocked;
                        const selected = registrasiType === key;

                        return (
                          <button
                            key={rule.item_key}
                            type="button"
                            disabled={disabled}
                            onClick={() => handleSelectRegistrasi(key)}
                            className={`text-left p-4 rounded-2xl border-2 transition-all space-y-1.5 ${disabled
                                ? 'bg-slate-100 border-slate-200 opacity-60 cursor-not-allowed'
                                : selected
                                  ? 'bg-[#0d1c32] text-white border-[#C9A227] shadow-lg cursor-pointer'
                                  : 'bg-white border-slate-200 hover:border-[#C9A227]/60 cursor-pointer'
                              }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold">{rule.label}</span>
                              {selected && <CheckCircle2 className="w-4 h-4 text-[#ffd56b] shrink-0" />}
                            </div>
                            <div
                              className={`text-base font-black font-mono ${selected ? 'text-[#ffd56b]' : 'text-[#9c7811]'
                                }`}
                            >
                              {event.payment_mode === 'free' || Number(rule.amount) === 0
                                ? 'GRATIS'
                                : formatRupiah(rule.amount)}
                            </div>
                            <div className={`text-[10px] ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                              {disabled
                                ? latberBlocked
                                  ? 'Kuota Latber Penuh'
                                  : 'Kuota Jersey Penuh'
                                : key === 'latber'
                                  ? 'Tanpa jersey (kolom jersey disembunyikan)'
                                  : key === 'jersey_only'
                                    ? 'Wajib pilih ukuran & tipe jersey'
                                    : 'Ikut lari + paket jersey'}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3. Seksi Jersey — REAKTIF (hilang total bila pilih 'latber') */}
                  {showJerseySection && (
                    <div className="space-y-5 pt-4 border-t border-black/5 animate-[fadeIn_0.2s_ease-out]">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h2 className="font-sans text-base font-black text-slate-900 flex items-center gap-2">
                          <Shirt className="w-4 h-4 text-[#C9A227]" />
                          <span>3. Pilihan Jersey *</span>
                        </h2>
                        {event.size_chart_url && (
                          <a
                            href={event.size_chart_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-bold text-[#9c7811] hover:underline inline-flex items-center gap-1"
                          >
                            <span>Lihat Size Chart</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>

                      {/* Jersey Type */}
                      <div className="space-y-2">
                        <span className="text-xs font-bold text-slate-700 block">Jersey Type *</span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {typeRules.map((t) => {
                            const selected = jerseyType === t.item_key;
                            return (
                              <button
                                key={t.item_key}
                                type="button"
                                onClick={() => {
                                  setJerseyType(t.item_key as LatberJerseyType);
                                  markTouched('jersey_type');
                                }}
                                className={`p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${selected
                                    ? 'bg-amber-50 border-[#C9A227] text-slate-900'
                                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                                  }`}
                              >
                                <div className="text-xs font-extrabold">{t.label}</div>
                                <div className="text-[11px] font-mono font-bold text-[#9c7811]">
                                  {formatFeeBadge(t.amount)}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                        {showErr('jersey_type') && (
                          <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>{fieldErrors.jersey_type}</span>
                          </p>
                        )}
                      </div>

                      {/* Ukuran Jersey */}
                      <div className="space-y-2.5">
                        <span className="text-xs font-bold text-slate-700 block">Ukuran Jersey *</span>
                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                          {sizeRules.map((s) => {
                            const isCustomOption = s.item_key === 'CUSTOM';
                            const selected = ukuranJersey === s.item_key;
                            return (
                              <button
                                key={s.item_key}
                                type="button"
                                onClick={() => {
                                  setUkuranJersey(s.item_key as LatberJerseySize);
                                  if (!isCustomOption) {
                                    setCustomJerseySize('');
                                  }
                                  markTouched('ukuran_jersey');
                                }}
                                className={`py-2.5 px-2 rounded-xl border-2 text-center transition-all cursor-pointer ${selected
                                    ? 'bg-[#0d1c32] text-[#ffd56b] border-[#C9A227]'
                                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                                  }`}
                              >
                                <div className="text-sm font-black font-mono">
                                  {isCustomOption ? 'Custom' : s.item_key}
                                </div>
                                {Number(s.amount) !== 0 && (
                                  <div className={`text-[9px] font-mono font-bold ${selected ? 'text-amber-200' : 'text-[#9c7811]'}`}>
                                    {isCustomOption ? `${formatFeeBadge(s.amount)}/XL` : formatFeeBadge(s.amount)}
                                  </div>
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {ukuranJersey === 'CUSTOM' && (
                          <div className="rounded-2xl bg-amber-50/70 border border-amber-300/80 p-3.5 space-y-2.5 animate-[fadeIn_0.2s_ease-out]">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <label htmlFor="lb-custom-size" className="text-xs font-bold text-slate-800">
                                Masukkan Ukuran Custom (Format XL, maks. {LATBER_MAX_XL_SIZE}XL) *
                              </label>
                              <span className="text-[10px] font-mono font-bold text-[#9c7811]">
                                {formatFeeBadge(customExtraUnitFee)} tiap tambah XL
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {([
                                { value: 'XXL', steps: 1 },
                                { value: '3XL', steps: 2 },
                                { value: '4XL', steps: 3 },
                                { value: '5XL', steps: 4 },
                                { value: '6XL', steps: 5 },
                              ] as const).map(({ value, steps }) => {
                                const extra = steps * customExtraUnitFee;
                                const active = parsedCustomSize?.normalizedSize === value;
                                return (
                                  <button
                                    key={value}
                                    type="button"
                                    onClick={() => {
                                      setCustomJerseySize(value);
                                      markTouched('custom_jersey_size');
                                    }}
                                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-bold cursor-pointer transition-all ${active
                                        ? 'bg-[#0d1c32] text-[#ffd56b] border-[#C9A227]'
                                        : 'bg-white border-amber-300 text-slate-700 hover:border-[#C9A227]'
                                      }`}
                                  >
                                    {value} (+{Math.round(extra / 1000)}k)
                                  </button>
                                );
                              })}
                            </div>

                            <input
                              id="lb-custom-size"
                              type="text"
                              value={customJerseySize}
                              onChange={(e) => {
                                setCustomJerseySize(e.target.value);
                                markTouched('custom_jersey_size');
                              }}
                              onBlur={() => markTouched('custom_jersey_size')}
                              placeholder={`Contoh: XXL, 3XL, 4XL s/d ${LATBER_MAX_XL_SIZE}XL (atau XXXL)`}
                              className={`w-full px-3.5 py-2.5 rounded-xl bg-white border text-sm font-mono outline-none transition-all ${showErr('custom_jersey_size')
                                  ? 'border-rose-500 bg-rose-50/40'
                                  : 'border-amber-400 focus:border-[#C9A227]'
                                }`}
                            />

                            {customJerseySize.trim() && parsedCustomSize?.normalizedSize && !parsedCustomSize.error && (
                              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>
                                  Tersimpan sebagai <strong className="font-mono">{parsedCustomSize.normalizedSize}</strong>
                                  {' • '}
                                  {parsedCustomSize.extraXlSteps > 0
                                    ? `${parsedCustomSize.extraXlSteps} tingkat di atas XL (${formatFeeBadge(parsedCustomSize.extraXlSteps * customExtraUnitFee)})`
                                    : 'Ukuran standar (+Rp 0)'}
                                </span>
                              </div>
                            )}

                            {showErr('custom_jersey_size') && (
                              <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                <span>{fieldErrors.custom_jersey_size}</span>
                              </p>
                            )}
                          </div>
                        )}

                        {showErr('ukuran_jersey') && (
                          <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>{fieldErrors.ukuran_jersey}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {submitErr && (
                    <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{submitErr}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || !registrasiType}
                    className="w-full py-3.5 px-6 rounded-2xl bg-[#0d1c32] hover:bg-slate-800 text-[#ffd56b] border-2 border-[#C9A227] text-sm font-black shadow-lg transition-all cursor-pointer disabled:opacity-50"
                  >
                    {submitting
                      ? 'Menyimpan Pendaftaran...'
                      : individuCalc?.order.isFree
                        ? 'Daftar Sekarang (Gratis)'
                        : 'Daftar & Lihat Instruksi Pembayaran'}
                  </button>
                </div>

                {/* Desktop Sticky Ringkasan Biaya */}
                <div className="lg:col-span-1">
                  <div className="lg:sticky lg:top-8 rounded-3xl bg-white border border-black/10 p-6 shadow-md space-y-4">
                    <h3 className="font-sans text-sm font-black uppercase tracking-wider text-slate-900">
                      Ringkasan Biaya
                    </h3>

                    {!individuCalc ? (
                      <p className="text-xs text-slate-500">Pilih paket registrasi untuk melihat rincian biaya.</p>
                    ) : (
                      <div className="space-y-2.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-600">
                            {getLatberRuleLabel(rules, 'registration', individuCalc.item.registrasi_type)}
                          </span>
                          <span className="font-mono font-bold text-slate-900">
                            {formatRupiah(individuCalc.item.base_amount)}
                          </span>
                        </div>
                        {showJerseySection && (
                          <>
                            <div className="flex justify-between">
                              <span className="text-slate-600">
                                Tipe ({jerseyType ? getLatberRuleLabel(rules, 'jersey_type', jerseyType) : 'belum dipilih'})
                              </span>
                              <span className="font-mono font-semibold text-slate-800">
                                {formatRupiah(individuCalc.item.jersey_type_fee)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-600">
                                Ukuran (
                                {individuCalc.item.ukuran_jersey ||
                                  (ukuranJersey === 'CUSTOM' ? 'belum valid' : 'belum dipilih')}
                                )
                              </span>
                              <span className="font-mono font-semibold text-slate-800">
                                {formatRupiah(individuCalc.item.jersey_size_fee)}
                              </span>
                            </div>
                          </>
                        )}
                        <div className="flex justify-between">
                          <span className="text-slate-600">Biaya Admin</span>
                          <span className="font-mono font-semibold text-slate-800">
                            {formatRupiah(individuCalc.order.adminFee)}
                          </span>
                        </div>
                        <div className="pt-3 border-t border-black/10 flex justify-between items-baseline">
                          <span className="text-sm font-black text-slate-900">Total Bayar</span>
                          <span className="text-xl font-black font-mono text-[#9c7811]">
                            {individuCalc.order.isFree
                              ? 'GRATIS'
                              : formatRupiah(individuCalc.order.totalPayment)}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 pt-1 leading-relaxed">
                          {individuCalc.order.isFree
                            ? 'Tidak memerlukan pembayaran. Data langsung tercatat terdaftar.'
                            : event.payment_mode === 'manual_transfer'
                              ? 'Setelah daftar, Anda akan melihat rekening transfer & form upload bukti transfer.'
                              : 'Integrasi QR Code QRIS iPaymu akan tampil setelah data tersimpan.'}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </form>
            )}

            {/* ================= MODE KOMUNITAS / BULK (EXCEL MIN. 5 ORG) ================= */}
            {mode === 'bulk' && (
              <form onSubmit={handleSubmitBulk} className="bg-white border border-black/10 rounded-3xl p-6 sm:p-8 space-y-6 shadow-md">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black/5 pb-4">
                  <div>
                    <h2 className="font-sans text-base sm:text-lg font-black text-slate-900">
                      Pendaftaran Komunitas / Bulk (Minimal {LATBER_BULK_MIN_PARTICIPANTS} Orang)
                    </h2>
                    <p className="text-xs text-slate-500">
                      1 transaksi pembayaran untuk seluruh anggota rombongan. <strong className="text-emerald-700">Biaya admin Rp 0.</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadLatberExcelTemplate(event.title)}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download Template Excel</span>
                  </button>
                </div>

                {/* Data PIC */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">Nama PIC / Koordinator *</label>
                    <input
                      required
                      value={picName}
                      onChange={(e) => setPicName(e.target.value)}
                      placeholder="Nama penanggung jawab"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#C9A227] outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">Nama Komunitas / Tim *</label>
                    <input
                      required
                      value={communityName}
                      onChange={(e) => setCommunityName(e.target.value)}
                      placeholder="Contoh: Mojokerto Runners"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#C9A227] outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">No. WhatsApp PIC *</label>
                    <input
                      required
                      type="tel"
                      value={picWhatsapp}
                      onChange={(e) => setPicWhatsapp(e.target.value)}
                      placeholder="081234567890"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono focus:border-[#C9A227] outline-none"
                    />
                  </div>
                </div>

                {/* Upload Excel */}
                <div className="rounded-2xl bg-slate-50 border-2 border-dashed border-slate-300 p-5 space-y-3">
                  <div className="flex items-start gap-3">
                    <FileSpreadsheet className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="text-xs space-y-1">
                      <p className="font-bold text-slate-900">Upload File Excel (.xlsx / .xls)</p>
                      <p className="text-slate-500">
                        Isi minimal <strong>{LATBER_BULK_MIN_PARTICIPANTS} peserta</strong>. Baris yang memilih <strong>Latber</strong> saja otomatis mengabaikan kolom Ukuran &amp; Tipe Jersey.
                      </p>
                    </div>
                  </div>
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={handleExcelUpload}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#0d1c32] file:text-[#ffd56b] hover:file:bg-slate-800 cursor-pointer"
                  />
                  {bulkFileName && (
                    <p className="text-[11px] font-semibold text-slate-600">
                      File terpilih: <span className="font-mono text-slate-900">{bulkFileName}</span>
                    </p>
                  )}
                  {bulkParseErr && (
                    <p className="text-xs text-rose-700 font-semibold flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{bulkParseErr}</span>
                    </p>
                  )}
                </div>

                {/* Pratinjau & Validasi Baris */}
                {bulkRows.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                      <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-800">
                        Total Baris: {bulkRows.length}
                      </span>
                      <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800">
                        Valid: {bulkSummary.validRows.length}
                      </span>
                      {bulkSummary.invalidRows.length > 0 && (
                        <span className="px-3 py-1 rounded-full bg-rose-100 text-rose-800">
                          Error: {bulkSummary.invalidRows.length}
                        </span>
                      )}
                      {bulkSummary.validRows.length < LATBER_BULK_MIN_PARTICIPANTS && (
                        <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900">
                          Minimal {LATBER_BULK_MIN_PARTICIPANTS} peserta valid!
                        </span>
                      )}
                    </div>

                    {(bulkSummary.quotaLatberExceeded || bulkSummary.quotaJerseyExceeded) && (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-semibold">
                        {bulkSummary.quotaLatberExceeded &&
                          `Slot Latber tidak mencukupi (butuh ${bulkSummary.neededLatber}, sisa ${quota?.remaining_latber}). `}
                        {bulkSummary.quotaJerseyExceeded &&
                          `Kuota Jersey tidak mencukupi (butuh ${bulkSummary.neededJersey}, sisa ${quota?.remaining_jersey}).`}
                      </div>
                    )}

                    <div className="rounded-2xl border border-black/10 overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 border-b border-black/10 text-[11px] text-slate-500">
                            <th className="py-2.5 px-3">Baris</th>
                            <th className="py-2.5 px-3">Nama</th>
                            <th className="py-2.5 px-3">Gender</th>
                            <th className="py-2.5 px-3">Registrasi</th>
                            <th className="py-2.5 px-3">Jersey</th>
                            <th className="py-2.5 px-3 text-right">Biaya</th>
                            <th className="py-2.5 px-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/5">
                          {bulkRows.map((row) => (
                            <tr
                              key={row.rowNumber}
                              className={row.isValid ? 'bg-white' : 'bg-rose-50/60'}
                            >
                              <td className="py-2.5 px-3 font-mono text-slate-500">#{row.rowNumber}</td>
                              <td className="py-2.5 px-3 font-semibold text-slate-900">{row.nama_lengkap}</td>
                              <td className="py-2.5 px-3 text-slate-600">{row.jenis_kelamin || '-'}</td>
                              <td className="py-2.5 px-3 text-slate-700">
                                {row.registrasi_type
                                  ? getLatberRuleLabel(rules, 'registration', row.registrasi_type)
                                  : '-'}
                              </td>
                              <td className="py-2.5 px-3 text-slate-600">
                                {row.registrasi_type === 'latber'
                                  ? '-'
                                  : row.jersey_type && row.ukuran_jersey
                                    ? (
                                      <span>
                                        {getLatberRuleLabel(rules, 'jersey_type', row.jersey_type)} /{' '}
                                        <strong className="font-mono">{row.ukuran_jersey}</strong>
                                        {row.jersey_size_fee > 0 && (
                                          <span className="ml-1 text-[10px] font-mono text-[#9c7811]">
                                            ({formatFeeBadge(row.jersey_size_fee)})
                                          </span>
                                        )}
                                      </span>
                                    )
                                    : '-'}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                                {row.isValid ? formatRupiah(row.total_amount) : '-'}
                              </td>
                              <td className="py-2.5 px-3">
                                {row.isValid ? (
                                  <span className="text-emerald-700 font-bold inline-flex items-center gap-1">
                                    <CheckCircle2 className="w-3.5 h-3.5" /> OK
                                  </span>
                                ) : (
                                  <span className="text-rose-700 text-[11px] font-semibold">
                                    {row.errors.join(' ')}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="text-xs text-amber-900">
                        <div className="font-bold">Total Rombongan ({bulkSummary.validRows.length} peserta)</div>
                        <div className="text-[11px] text-emerald-700 font-semibold">
                          Biaya admin mode Bulk: Rp 0
                        </div>
                      </div>
                      <div className="text-2xl font-black font-mono text-[#9c7811]">
                        {bulkSummary.order.isFree
                          ? 'GRATIS'
                          : formatRupiah(bulkSummary.order.totalPayment)}
                      </div>
                    </div>
                  </div>
                )}

                {submitErr && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{submitErr}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={bulkSubmitting || !bulkSummary.canSubmit}
                  className="w-full py-3.5 px-6 rounded-2xl bg-[#0d1c32] hover:bg-slate-800 text-[#ffd56b] border-2 border-[#C9A227] text-sm font-black shadow-lg inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-4 h-4" />
                  <span>
                    {bulkSubmitting
                      ? 'Menyimpan Rombongan...'
                      : bulkSummary.order.isFree
                        ? `Daftar Komunitas Gratis (${bulkSummary.validRows.length} Org)`
                        : `Daftar Komunitas (${bulkSummary.validRows.length} Org) & Lihat Rekening`}
                  </span>
                </button>
              </form>
            )}
          </div>
        )}

        <LatberPromoFooter variant={hasDetailBg ? 'dark' : 'light'} />
      </div>

      {/* Compact Sticky Bottom Total Bar pada Mobile (saat Mode Individu & belum submit) */}
      {!activePayment && regOpenState.isOpen && mode === 'individu' && individuCalc && (
        <div className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-[#0d1c32]/95 backdrop-blur-md border-t border-[#C9A227]/40 px-4 py-3 flex items-center justify-between gap-3 text-white shadow-2xl">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-slate-300 block">Total Bayar</span>
            <span className="text-lg font-black font-mono text-[#ffd56b]">
              {individuCalc.order.isFree
                ? 'GRATIS'
                : formatRupiah(individuCalc.order.totalPayment)}
            </span>
          </div>
          <span className="text-[11px] text-slate-200 font-semibold truncate">
            {getLatberRuleLabel(rules, 'registration', individuCalc.item.registrasi_type)}
          </span>
        </div>
      )}
    </div>
  );
}
