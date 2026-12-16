'use client';

import React, { useState } from 'react';
import { FolderOpen, X } from 'lucide-react';
import MediaLibraryModal from './MediaLibraryModal';

interface MediaFieldInputProps {
  label?: string;
  value: string;
  onChange: (nextUrl: string) => void;
  placeholder?: string;
  hint?: string;
  modalTitle?: string;
}

const MINI_CHECKERBOARD: React.CSSProperties = {
  backgroundColor: '#1e293b',
  backgroundImage:
    'linear-gradient(45deg, #334155 25%, transparent 25%), linear-gradient(-45deg, #334155 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #334155 75%), linear-gradient(-45deg, transparent 75%, #334155 75%)',
  backgroundSize: '10px 10px',
  backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0px',
};

export default function MediaFieldInput({
  label,
  value,
  onChange,
  placeholder = 'https://... atau pilih dari Media Library',
  hint,
  modalTitle,
}: MediaFieldInputProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-1.5">
      {label && <label className="font-bold text-slate-300 block">{label}</label>}
      <div className="flex items-center gap-2">
        {value?.trim() && (
          <div
            className="w-10 h-10 rounded-xl border border-white/15 shrink-0 flex items-center justify-center p-1 overflow-hidden"
            style={MINI_CHECKERBOARD}
          >
            <img src={value.trim()} alt="" className="max-w-full max-h-full object-contain" />
          </div>
        )}
        <div className="relative flex-1 min-w-0">
          <input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full px-3.5 py-2.5 pr-8 rounded-xl bg-black/40 border border-white/15 text-white outline-none focus:border-[#e9c176] text-xs"
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              title="Kosongkan URL"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-[#e9c176] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
        >
          <FolderOpen className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Media</span>
        </button>
      </div>
      {hint && <p className="text-[11px] text-slate-400 leading-relaxed">{hint}</p>}

      <MediaLibraryModal
        isOpen={open}
        onClose={() => setOpen(false)}
        onSelect={(url) => onChange(url)}
        title={modalTitle}
      />
    </div>
  );
}
