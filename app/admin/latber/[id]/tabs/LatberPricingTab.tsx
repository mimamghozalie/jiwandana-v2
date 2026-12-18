'use client';

import React, { useMemo, useState } from 'react';
import { Calculator, Plus, Save, Trash2 } from 'lucide-react';
import {
  LATBER_MAX_XL_SIZE,
  calculateLatberItemPrice,
  calculateLatberOrderTotals,
  formatRupiah,
  normalizeJerseyVariants,
  type LatberEventRecord,
  type LatberJerseySize,
  type LatberJerseyType,
  type LatberJerseyVariant,
  type LatberPricingRule,
  type LatberRegistrationType,
} from '@/lib/latberPricing';
import MediaFieldInput from '@/components/admin/media/MediaFieldInput';

interface LatberPricingTabProps {
  event: LatberEventRecord;
  setEvent: React.Dispatch<React.SetStateAction<LatberEventRecord | null>>;
  rules: LatberPricingRule[];
  setRules: React.Dispatch<React.SetStateAction<LatberPricingRule[]>>;
  saving: boolean;
  onSaveRules: () => Promise<void>;
}

export default function LatberPricingTab({
  event,
  setEvent,
  rules,
  setRules,
  saving,
  onSaveRules,
}: LatberPricingTabProps) {
  // State lokal kalkulator simulasi harga live
  const [simMode, setSimMode] = useState<'individu' | 'bulk'>('individu');
  const [simRegType, setSimRegType] = useState<LatberRegistrationType>('latber_jersey');
  const [simJerseyType, setSimJerseyType] = useState<LatberJerseyType>('short_sleeve');
  const [simJerseyVariant, setSimJerseyVariant] = useState<string>('');
  const [simJerseySize, setSimJerseySize] = useState<LatberJerseySize>('L');
  const [simCustomSize, setSimCustomSize] = useState<string>('XXL');

  const updateRule = (ruleType: string, itemKey: string, patch: Partial<LatberPricingRule>) => {
    setRules((prev) =>
      prev.map((r) =>
        r.rule_type === ruleType && r.item_key === itemKey ? { ...r, ...patch } : r
      )
    );
  };

  const simCalc = useMemo(() => {
    const applyBulkDiscount = simMode === 'bulk' && event.payment_mode !== 'free';
    const item = calculateLatberItemPrice(rules, {
      registrasi_type: simRegType,
      jersey_type: simRegType === 'latber' ? null : simJerseyType,
      jersey_variant: simRegType === 'latber' ? null : simJerseyVariant || null,
      ukuran_jersey: simRegType === 'latber' ? null : simJerseySize,
      custom_jersey_size: simRegType === 'latber' || simJerseySize !== 'CUSTOM' ? null : simCustomSize,
      registration_mode: applyBulkDiscount ? 'bulk' : 'individu',
    });
    const order = calculateLatberOrderTotals({
      mode: simMode,
      eventPaymentMode: event.payment_mode || 'manual_transfer',
      eventAdminFee: event.admin_fee || 0,
      itemsTotal: item.total_amount,
    });
    return { item, order };
  }, [rules, simRegType, simJerseyType, simJerseyVariant, simJerseySize, simCustomSize, simMode, event]);

  const regRules = rules.filter((r) => r.rule_type === 'registration');
  const typeRules = rules.filter((r) => r.rule_type === 'jersey_type');
  const sizeRules = rules.filter((r) => r.rule_type === 'jersey_size' && r.item_key !== 'XXL');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs">
      <div className="lg:col-span-2 space-y-5">
        {/* A. Biaya Admin Individu */}
        <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3">
          <h3 className="font-sans text-sm font-bold text-white">Biaya Admin Transaksi</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div>
              <label className="font-semibold text-slate-300 block mb-1">Biaya Admin Individu (Rp)</label>
              <input
                type="number"
                min={0}
                value={event.admin_fee}
                onChange={(e) => setEvent({ ...event, admin_fee: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none focus:border-cyan-400"
              />
            </div>
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[11px]">
              Mode <strong>Komunitas / Bulk (min. 5 org)</strong> otomatis <strong>Rp 0</strong> biaya admin per rombongan.
            </div>
          </div>
        </div>

        {/* B. Harga Dasar Registrasi */}
        <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3">
          <div>
            <h3 className="font-sans text-sm font-bold text-white">1. Harga Dasar &amp; Diskon Kelompok per Jenis Registrasi</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Nominal <strong className="text-emerald-300">Diskon Bulk</strong> otomatis memotong biaya per peserta pada pendaftaran kelompok (min. 5 org, event non-gratis).
            </p>
          </div>
          <div className="hidden sm:grid grid-cols-12 gap-2.5 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <div className="col-span-4">Nama Paket</div>
            <div className="col-span-3">Harga Normal (Rp)</div>
            <div className="col-span-3 text-emerald-300">Diskon Bulk / Org (Rp)</div>
            <div className="col-span-2 text-right">Status</div>
          </div>
          <div className="space-y-2">
            {regRules.map((r) => (
              <div
                key={r.item_key}
                className="grid grid-cols-12 gap-2.5 items-center p-3 rounded-xl bg-black/30 border border-white/5"
              >
                <div className="col-span-12 sm:col-span-4">
                  <input
                    value={r.label}
                    onChange={(e) => updateRule(r.rule_type, r.item_key, { label: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-white font-semibold"
                  />
                </div>
                <div className="col-span-5 sm:col-span-3">
                  <label className="sm:hidden text-[10px] text-slate-400 block mb-0.5">Harga Normal (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={r.amount}
                    onChange={(e) => updateRule(r.rule_type, r.item_key, { amount: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-[#e9c176] font-mono"
                  />
                </div>
                <div className="col-span-5 sm:col-span-3">
                  <label className="sm:hidden text-[10px] text-emerald-300 block mb-0.5">Diskon Bulk (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    value={r.bulk_discount ?? 0}
                    onChange={(e) =>
                      updateRule(r.rule_type, r.item_key, {
                        bulk_discount: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-emerald-500/25 text-emerald-300 font-mono"
                  />
                </div>
                <label className="col-span-2 flex justify-end items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={r.is_enabled}
                    onChange={(e) => updateRule(r.rule_type, r.item_key, { is_enabled: e.target.checked })}
                    className="w-4 h-4 accent-cyan-500"
                  />
                  <span className="hidden sm:inline text-[10px] text-slate-400">Aktif</span>
                </label>
              </div>
            ))}
          </div>
        </div>

        {/* C. Penyesuaian Jersey Type & Varian Gambar */}
        <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3">
          <div>
            <h3 className="font-sans text-sm font-bold text-white">2. Penyesuaian Biaya &amp; Varian Gambar Tipe Jersey</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Tambahkan 2 atau lebih varian gambar (mis. <strong className="text-slate-200">GREEN</strong>, <strong className="text-slate-200">BLUE</strong>). Jika suatu jenis punya varian, peserta <strong>wajib</strong> memilih salah satu lewat tombol <em>Pilih Warna Jersey</em>. Harga tetap mengikuti baris Tipe Jersey.
            </p>
          </div>
          <div className="space-y-3">
            {typeRules.map((r) => {
              const rawVariants: LatberJerseyVariant[] = Array.isArray(r.variants) ? r.variants : [];
              const setVariants = (next: LatberJerseyVariant[]) =>
                updateRule(r.rule_type, r.item_key, { variants: next });

              return (
                <div
                  key={r.item_key}
                  className="p-3 rounded-2xl bg-black/30 border border-white/10 space-y-3"
                >
                  <div className="grid grid-cols-12 gap-2.5 items-center">
                    <div className="col-span-5">
                      <input
                        value={r.label}
                        onChange={(e) => updateRule(r.rule_type, r.item_key, { label: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-white font-semibold"
                      />
                    </div>
                    <div className="col-span-5">
                      <input
                        type="number"
                        value={r.amount}
                        onChange={(e) => updateRule(r.rule_type, r.item_key, { amount: Number(e.target.value) || 0 })}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-cyan-300 font-mono"
                      />
                    </div>
                    <label className="col-span-2 flex justify-end items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={r.is_enabled}
                        onChange={(e) => updateRule(r.rule_type, r.item_key, { is_enabled: e.target.checked })}
                        className="w-4 h-4 accent-cyan-500"
                      />
                      <span className="hidden sm:inline text-[10px] text-slate-400">Aktif</span>
                    </label>
                  </div>

                  {/* Varian Gambar Jersey */}
                  <div className="pl-2 sm:pl-3 border-l-2 border-cyan-500/30 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-300">
                        Varian / Warna ({rawVariants.length})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setVariants([
                            ...rawVariants,
                            { key: `var-${Date.now()}-${rawVariants.length}`, label: '', image_url: '' },
                          ])
                        }
                        className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Tambah Varian</span>
                      </button>
                    </div>

                    {rawVariants.length > 0 && (
                      <div className="space-y-2">
                        {rawVariants.map((v, vIdx) => (
                          <div
                            key={`${r.item_key}-${v.key}-${vIdx}`}
                            className="p-2.5 rounded-xl bg-black/35 border border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                          >
                            <div className="sm:col-span-4">
                              <input
                                value={v.label}
                                onChange={(e) => {
                                  const next = rawVariants.map((item, idx) =>
                                    idx === vIdx ? { ...item, label: e.target.value } : item
                                  );
                                  setVariants(next);
                                }}
                                placeholder="Nama varian (mis. GREEN)"
                                className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white text-xs font-mono outline-none focus:border-cyan-400"
                              />
                            </div>
                            <div className="sm:col-span-7">
                              <MediaFieldInput
                                value={v.image_url}
                                onChange={(url) => {
                                  const next = rawVariants.map((item, idx) =>
                                    idx === vIdx ? { ...item, image_url: url } : item
                                  );
                                  setVariants(next);
                                }}
                                placeholder="Pilih / upload foto varian"
                                modalTitle={`Pilih Foto ${r.label} — ${v.label || `Varian ${vIdx + 1}`}`}
                              />
                            </div>
                            <div className="sm:col-span-1 flex justify-end">
                              <button
                                type="button"
                                onClick={() => setVariants(rawVariants.filter((_, idx) => idx !== vIdx))}
                                title="Hapus varian"
                                className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* D. Penyesuaian Ukuran Jersey */}
        <div className="rounded-3xl bg-[#0c1829] border border-white/10 p-5 space-y-3">
          <div>
            <h3 className="font-sans text-sm font-bold text-white">3. Penyesuaian Biaya Ukuran Jersey (+/-)</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Khusus baris <strong className="font-mono text-slate-200">CUSTOM</strong>: nominal adalah tarif{' '}
              <strong>per penambahan XL di atas XL</strong> (mis. 5000 → XXL=+5k, 3XL=+10k, 4XL=+15k, s/d {LATBER_MAX_XL_SIZE}XL).
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {sizeRules.map((r) => (
              <div
                key={r.item_key}
                className={`flex items-center gap-2 p-2.5 rounded-xl bg-black/30 border border-white/5 ${
                  r.item_key === 'CUSTOM' ? 'sm:col-span-2 border-amber-500/25' : ''
                }`}
              >
                <span className={`${r.item_key === 'CUSTOM' ? 'w-28 text-[11px]' : 'w-10'} font-mono font-bold text-white shrink-0`}>
                  {r.item_key === 'CUSTOM' ? 'CUSTOM (/XL)' : r.item_key}
                </span>
                <input
                  type="number"
                  value={r.amount}
                  onChange={(e) => updateRule(r.rule_type, r.item_key, { amount: Number(e.target.value) || 0 })}
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/10 text-cyan-300 font-mono"
                />
                <input
                  type="checkbox"
                  checked={r.is_enabled}
                  onChange={(e) => updateRule(r.rule_type, r.item_key, { is_enabled: e.target.checked })}
                  className="w-4 h-4 accent-cyan-500"
                  title="Aktif / Nonaktif"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onSaveRules}
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Aturan Biaya'}</span>
          </button>
        </div>
      </div>

      {/* Simulasi Kalkulator Harga Live */}
      <div className="lg:col-span-1">
        <div className="sticky top-24 rounded-3xl bg-gradient-to-br from-[#102238] to-[#0a1424] border border-cyan-500/30 p-5 space-y-4 shadow-xl">
          <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm">
            <Calculator className="w-4 h-4" />
            <span>Simulasi Biaya Live</span>
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/40 border border-white/10">
              <button
                type="button"
                onClick={() => setSimMode('individu')}
                className={`py-1.5 rounded-lg font-bold cursor-pointer ${
                  simMode === 'individu' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                Individu
              </button>
              <button
                type="button"
                onClick={() => setSimMode('bulk')}
                className={`py-1.5 rounded-lg font-bold cursor-pointer ${
                  simMode === 'bulk' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400'
                }`}
              >
                Bulk (Fee 0)
              </button>
            </div>

            <div className="space-y-1">
              <label className="text-slate-400 font-semibold">Registrasi</label>
              <select
                value={simRegType}
                onChange={(e) => setSimRegType(e.target.value as LatberRegistrationType)}
                className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
              >
                <option value="latber">Latber</option>
                <option value="jersey_only">Jersey Only</option>
                <option value="latber_jersey">Latber + Jersey</option>
              </select>
            </div>

            {simRegType !== 'latber' && (
              <>
                <div className="space-y-1">
                  <label className="text-slate-400 font-semibold">Tipe Jersey</label>
                  <select
                    value={simJerseyType}
                    onChange={(e) => {
                      setSimJerseyType(e.target.value as LatberJerseyType);
                      setSimJerseyVariant('');
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
                  >
                    {typeRules.map((r) => (
                      <option key={r.item_key} value={r.item_key}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                {(() => {
                  const simRule = typeRules.find((r) => r.item_key === simJerseyType);
                  const simVars = simRule ? normalizeJerseyVariants(simRule.variants) : [];
                  if (simVars.length === 0) return null;
                  return (
                    <div className="space-y-1">
                      <label className="text-slate-400 font-semibold">Varian Jersey</label>
                      <select
                        value={simJerseyVariant}
                        onChange={(e) => setSimJerseyVariant(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
                      >
                        <option value="">-- Pilih Varian --</option>
                        {simVars.map((v) => (
                          <option key={v.key} value={v.label}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })()}
                <div className="space-y-1">
                  <label className="text-slate-400 font-semibold">Ukuran Jersey</label>
                  <select
                    value={simJerseySize}
                    onChange={(e) => setSimJerseySize(e.target.value as LatberJerseySize)}
                    className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none"
                  >
                    {sizeRules.map((r) => (
                      <option key={r.item_key} value={r.item_key}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                {simJerseySize === 'CUSTOM' && (
                  <div className="space-y-1">
                    <label className="text-slate-400 font-semibold">Ukuran Custom (XXL–{LATBER_MAX_XL_SIZE}XL)</label>
                    <input
                      value={simCustomSize}
                      onChange={(e) => setSimCustomSize(e.target.value)}
                      placeholder="XXL / 3XL"
                      className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white font-mono outline-none"
                    />
                    {simCalc.item.errors.length > 0 && (
                      <p className="text-[10px] text-rose-300">{simCalc.item.errors.join(' ')}</p>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="pt-3 border-t border-white/10 space-y-2 font-mono">
            <div className="flex justify-between text-slate-300">
              <span>Harga Dasar</span>
              <span>{formatRupiah(simCalc.item.base_amount)}</span>
            </div>
            {simCalc.item.includes_jersey && (
              <>
                <div className="flex justify-between text-slate-300">
                  <span>Tipe Jersey</span>
                  <span>{formatRupiah(simCalc.item.jersey_type_fee)}</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Ukuran Jersey</span>
                  <span>{formatRupiah(simCalc.item.jersey_size_fee)}</span>
                </div>
              </>
            )}
            {simCalc.item.bulk_discount > 0 && (
              <div className="flex justify-between text-emerald-300">
                <span>Diskon Kelompok</span>
                <span>-{formatRupiah(simCalc.item.bulk_discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-300">
              <span>Biaya Admin</span>
              <span>{formatRupiah(simCalc.order.adminFee)}</span>
            </div>
            <div className="pt-2 border-t border-white/10 flex justify-between text-sm font-bold text-[#e9c176]">
              <span>Total</span>
              <span>{formatRupiah(simCalc.order.totalPayment)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
