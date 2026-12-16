'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckCircle2,
  Copy,
  FolderOpen,
  Grid,
  Image as ImageIcon,
  List,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
  AlertTriangle,
} from 'lucide-react';

export interface MediaAssetItem {
  id: string;
  name: string;
  path: string;
  folder: string;
  url: string;
  size: number;
  mimeType: string;
  updatedAt: string | null;
}

interface MediaLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (url: string, item?: MediaAssetItem) => void;
  title?: string;
}

const CHECKERBOARD_STYLE: React.CSSProperties = {
  backgroundColor: '#1e293b',
  backgroundImage:
    'linear-gradient(45deg, #334155 25%, transparent 25%), linear-gradient(-45deg, #334155 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #334155 75%), linear-gradient(-45deg, transparent 75%, #334155 75%)',
  backgroundSize: '14px 14px',
  backgroundPosition: '0 0, 0 7px, 7px -7px, -7px 0px',
};

const AUTO_COMPRESS_THRESHOLD = 4 * 1024 * 1024; // 4 MB (aman di bawah batas 4.5 MB Vercel & 5 MB bucket)
const RASTER_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

async function loadImageElement(file: File): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; cleanup: () => void }> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      cleanup: () => bitmap.close(),
    };
  }
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Gagal membaca gambar.'));
    el.src = url;
  });
  return {
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
    cleanup: () => URL.revokeObjectURL(url),
  };
}

async function compressImageToWebP(
  file: File,
  autoConvertAll: boolean
): Promise<{ file: File; compressed: boolean; originalSize: number }> {
  const originalSize = file.size;
  const mustCompress = originalSize > AUTO_COMPRESS_THRESHOLD;

  // SVG atau non-raster dilewati tanpa diubah
  if (!RASTER_TYPES.has(file.type)) {
    return { file, compressed: false, originalSize };
  }
  if (!autoConvertAll && !mustCompress) {
    return { file, compressed: false, originalSize };
  }

  let loaded: Awaited<ReturnType<typeof loadImageElement>> | null = null;
  try {
    loaded = await loadImageElement(file);
    const passes = mustCompress
      ? [
          { maxDim: 1600, quality: 0.82 },
          { maxDim: 1280, quality: 0.72 },
          { maxDim: 1024, quality: 0.62 },
        ]
      : [{ maxDim: 1600, quality: 0.82 }];

    let bestBlob: Blob | null = null;
    for (const pass of passes) {
      const scale = Math.min(1, pass.maxDim / Math.max(loaded.width || 1, loaded.height || 1));
      const targetW = Math.max(1, Math.round(loaded.width * scale));
      const targetH = Math.max(1, Math.round(loaded.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      // Tanpa fill background agar transparansi alpha PNG tetap terjaga di WebP
      ctx.clearRect(0, 0, targetW, targetH);
      loaded.draw(ctx, targetW, targetH);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/webp', pass.quality)
      );
      if (!blob) continue;
      bestBlob = blob;
      if (blob.size <= AUTO_COMPRESS_THRESHOLD) break;
    }

    if (!bestBlob) {
      return { file, compressed: false, originalSize };
    }

    // Jika bukan kasus wajib (> 4 MB) dan hasil WebP ternyata lebih besar, pakai file asli
    if (!mustCompress && bestBlob.size >= originalSize) {
      return { file, compressed: false, originalSize };
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'image';
    const webpFile = new File([bestBlob], `${baseName}.webp`, {
      type: 'image/webp',
      lastModified: Date.now(),
    });
    return { file: webpFile, compressed: true, originalSize };
  } catch {
    return { file, compressed: false, originalSize };
  } finally {
    loaded?.cleanup();
  }
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatShortDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function MediaLibraryModal({
  isOpen,
  onClose,
  onSelect,
  title = 'Media Library — latber-assets',
}: MediaLibraryModalProps) {
  const [mounted, setMounted] = useState(false);
  const [items, setItems] = useState<MediaAssetItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name' | 'size'>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedItem, setSelectedItem] = useState<MediaAssetItem | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [autoWebp, setAutoWebp] = useState(true);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const fetchMedia = useCallback(
    async (opts?: { q?: string; sort?: 'newest' | 'oldest' | 'name' | 'size' }) => {
      const q = opts?.q ?? searchQuery;
      const sort = opts?.sort ?? sortBy;
      setLoading(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams();
        if (q.trim()) params.set('q', q.trim());
        params.set('sort', sort);
        const res = await fetch(`/api/admin/media?${params.toString()}`, {
          cache: 'no-store',
        });
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.message || 'Gagal memuat daftar media.');
        }
        const loaded: MediaAssetItem[] = json.data?.items || [];
        setItems(loaded);
        setSelectedItem((prev) =>
          prev ? loaded.find((item) => item.path === prev.path) || null : null
        );
      } catch (err: any) {
        setErrorMsg(err.message || 'Gagal memuat Media Library.');
      } finally {
        setLoading(false);
      }
    },
    [searchQuery, sortBy]
  );

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      fetchMedia({ q: searchQuery, sort: sortBy });
    }, searchQuery.trim() ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [isOpen, searchQuery, sortBy]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const handleUploadFiles = async (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    setUploading(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const processed = await Promise.all(
        files.map((f) => compressImageToWebP(f, autoWebp))
      );
      const compressedItems = processed.filter((p) => p.compressed);
      const totalBefore = compressedItems.reduce((sum, p) => sum + p.originalSize, 0);
      const totalAfter = compressedItems.reduce((sum, p) => sum + p.file.size, 0);

      const fd = new FormData();
      processed.forEach((p) => fd.append('files', p.file));
      const res = await fetch('/api/admin/media', { method: 'POST', body: fd });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal mengunggah file.');
      }

      const uploaded: MediaAssetItem[] = json.data?.uploaded || [];
      const baseMsg = json.message || `${uploaded.length} file berhasil diunggah.`;
      setStatusMsg(
        compressedItems.length > 0
          ? `${baseMsg} (Auto WebP: ${formatFileSize(totalBefore)} → ${formatFileSize(totalAfter)})`
          : baseMsg
      );
      await fetchMedia();
      if (uploaded[0]) {
        setSelectedItem(uploaded[0]);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal mengunggah file.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteSelected = async () => {
    if (!selectedItem) return;
    if (!window.confirm(`Hapus file "${selectedItem.name}" secara permanen dari storage?`)) return;
    setDeleting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/admin/media', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: selectedItem.path }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Gagal menghapus file.');
      }
      setStatusMsg(`File "${selectedItem.name}" dihapus.`);
      setSelectedItem(null);
      await fetchMedia();
    } catch (err: any) {
      setErrorMsg(err.message || 'Gagal menghapus file.');
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleConfirmSelect = () => {
    if (!selectedItem) return;
    onSelect(selectedItem.url, selectedItem);
    onClose();
  };

  if (!mounted || !isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 font-sans"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="media-library-title"
        className="w-full max-w-5xl h-[88vh] max-h-[780px] rounded-3xl bg-[#0c1829] border border-white/15 shadow-2xl flex flex-col overflow-hidden text-white"
        onClick={(e) => e.stopPropagation()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setIsDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleUploadFiles(e.dataTransfer.files);
        }}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 shrink-0 bg-[#0d1c32]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#e9c176]/15 border border-[#e9c176]/30 flex items-center justify-center text-[#e9c176] shrink-0">
              <FolderOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="media-library-title" className="font-sans text-sm sm:text-base font-bold text-white truncate">
                {title}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Folder <span className="font-mono text-[#e9c176]">latber-assets</span> • PNG, JPG, WebP, SVG • Auto-kompres WebP &gt; 4 MB (batas 5 MB)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              multiple
              className="hidden"
              onChange={(e) => handleUploadFiles(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="px-3.5 py-2 rounded-xl bg-[#e9c176] hover:bg-[#f0cf8b] text-[#0d1c32] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {uploading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              <span>{uploading ? 'Mengunggah...' : 'Upload'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Media Library"
              className="p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="px-5 py-3 border-b border-white/10 flex flex-wrap items-center gap-2.5 shrink-0 bg-black/20 text-xs">
          <form
            className="flex-1 min-w-[200px] flex items-center gap-2 px-3 py-2 rounded-xl bg-black/40 border border-white/15"
            onSubmit={(e) => {
              e.preventDefault();
              fetchMedia({ q: searchQuery });
            }}
          >
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama file..."
              className="w-full bg-transparent text-white placeholder:text-slate-500 outline-none text-xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  fetchMedia({ q: '' });
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </form>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'name' | 'size')}
            aria-label="Urutkan media"
            className="px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-slate-200 outline-none text-xs"
          >
            <option value="newest">Upload Terbaru</option>
            <option value="oldest">Upload Terlama</option>
            <option value="name">Nama (A–Z)</option>
            <option value="size">Ukuran Terbesar</option>
          </select>

          <div className="inline-flex rounded-xl bg-black/40 border border-white/15 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title="Grid View"
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === 'grid' ? 'bg-white/15 text-[#e9c176]' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              title="List View"
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === 'list' ? 'bg-white/15 text-[#e9c176]' : 'text-slate-400 hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>

          <label
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/15 text-[11px] font-semibold text-slate-200 cursor-pointer select-none"
            title="Konversi PNG/JPG ke WebP transparan otomatis; file > 4 MB selalu dikompres"
          >
            <input
              type="checkbox"
              checked={autoWebp}
              onChange={(e) => setAutoWebp(e.target.checked)}
              className="w-3.5 h-3.5 accent-[#e9c176]"
            />
            <span>Auto WebP</span>
          </label>

          <button
            type="button"
            onClick={() => fetchMedia()}
            disabled={loading}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Feedback Banner */}
        {(errorMsg || statusMsg) && (
          <div className="px-5 pt-3 shrink-0">
            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-200 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {statusMsg && !errorMsg && (
              <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{statusMsg}</span>
              </div>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden relative">
          {/* Drag Overlay */}
          {isDragging && (
            <div className="absolute inset-0 z-20 bg-[#0d1c32]/90 border-2 border-dashed border-[#e9c176] m-3 rounded-2xl flex flex-col items-center justify-center gap-2 pointer-events-none">
              <Upload className="w-9 h-9 text-[#e9c176]" />
              <p className="text-sm font-bold text-white">Lepaskan file untuk upload ke latber-assets</p>
              <p className="text-xs text-slate-300">PNG, JPG, WebP, atau SVG (maks. 5 MB)</p>
            </div>
          )}

          {/* File Explorer */}
          <div className="flex-1 overflow-y-auto p-5">
            {loading ? (
              <div className="h-full flex items-center justify-center gap-2 text-xs text-slate-400">
                <RefreshCw className="w-5 h-5 text-[#e9c176] animate-spin" />
                <span>Memuat file dari latber-assets...</span>
              </div>
            ) : items.length === 0 ? (
              <div className="h-full min-h-[220px] rounded-2xl border-2 border-dashed border-white/15 flex flex-col items-center justify-center gap-3 text-center p-6">
                <ImageIcon className="w-10 h-10 text-slate-600" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-white">
                    {searchQuery.trim()
                      ? `Tidak ada file yang cocok dengan "${searchQuery.trim()}"`
                      : 'Belum ada file di latber-assets'}
                  </p>
                  <p className="text-xs text-slate-400">
                    {searchQuery.trim()
                      ? 'Coba kata kunci lain atau hapus pencarian untuk melihat semua file.'
                      : 'Seret & lepas gambar PNG/JPG/WebP/SVG ke sini atau klik tombol Upload di atas.'}
                  </p>
                </div>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {items.map((item) => {
                  const selected = selectedItem?.path === item.path;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      onDoubleClick={() => {
                        onSelect(item.url, item);
                        onClose();
                      }}
                      className={`group rounded-2xl border overflow-hidden text-left transition-all cursor-pointer flex flex-col ${
                        selected
                          ? 'border-[#e9c176] ring-2 ring-[#e9c176]/40 bg-white/10'
                          : 'border-white/10 bg-black/30 hover:border-white/30'
                      }`}
                    >
                      <div
                        className="relative aspect-square w-full flex items-center justify-center p-3 overflow-hidden"
                        style={CHECKERBOARD_STYLE}
                      >
                        <img
                          src={item.url}
                          alt={item.name}
                          className="max-w-full max-h-full object-contain"
                          loading="lazy"
                        />
                        {selected && (
                          <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#e9c176] text-[#0d1c32] flex items-center justify-center shadow">
                            <Check className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>
                      <div className="p-2.5 space-y-0.5 min-w-0">
                        <div className="text-[11px] font-semibold text-white truncate" title={item.name}>
                          {item.name}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 flex items-center justify-between gap-2">
                          <span>{formatFileSize(item.size)}</span>
                          <span>{formatShortDate(item.updatedAt)}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-white/10 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-white/5 border-b border-white/10 text-[11px] text-slate-400">
                      <th className="py-2 px-3">File</th>
                      <th className="py-2 px-3">Ukuran</th>
                      <th className="py-2 px-3">Diperbarui</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {items.map((item) => {
                      const selected = selectedItem?.path === item.path;
                      return (
                        <tr
                          key={item.path}
                          onClick={() => setSelectedItem(item)}
                          onDoubleClick={() => {
                            onSelect(item.url, item);
                            onClose();
                          }}
                          className={`cursor-pointer transition-colors ${
                            selected ? 'bg-[#e9c176]/15' : 'hover:bg-white/[0.04]'
                          }`}
                        >
                          <td className="py-2 px-3">
                            <div className="flex items-center gap-2.5">
                              <div
                                className="w-9 h-9 rounded-lg flex items-center justify-center p-1 shrink-0 border border-white/10"
                                style={CHECKERBOARD_STYLE}
                              >
                                <img src={item.url} alt="" className="max-w-full max-h-full object-contain" />
                              </div>
                              <span className="font-mono text-white truncate max-w-[260px]" title={item.name}>
                                {item.name}
                              </span>
                            </div>
                          </td>
                          <td className="py-2 px-3 font-mono text-slate-300">{formatFileSize(item.size)}</td>
                          <td className="py-2 px-3 text-slate-400">{formatShortDate(item.updatedAt)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Detail Sidebar */}
          <div className="w-full md:w-72 shrink-0 border-t md:border-t-0 md:border-l border-white/10 bg-black/25 p-4 flex flex-col justify-between gap-4">
            {selectedItem ? (
              <>
                <div className="space-y-3 overflow-y-auto">
                  <div
                    className="w-full aspect-video md:aspect-square rounded-2xl border border-white/15 flex items-center justify-center p-4 overflow-hidden"
                    style={CHECKERBOARD_STYLE}
                  >
                    <img
                      src={selectedItem.url}
                      alt={selectedItem.name}
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="font-mono font-bold text-white break-all">{selectedItem.name}</div>
                    <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5 font-mono">
                      <span>{formatFileSize(selectedItem.size)}</span>
                      <span>{selectedItem.mimeType || 'image'}</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Diperbarui: {formatShortDate(selectedItem.updatedAt)}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleConfirmSelect}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#e9c176] hover:bg-[#f0cf8b] text-[#0d1c32] text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Pilih Media</span>
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(selectedItem.url)}
                      className="py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedUrl ? 'Tersalin' : 'Salin URL'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteSelected}
                      disabled={deleting}
                      className="py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-500 gap-2 py-6">
                <ImageIcon className="w-7 h-7 text-slate-600" />
                <span>Pilih salah satu gambar untuk melihat preview, menyalin URL, atau menggunakannya.</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
