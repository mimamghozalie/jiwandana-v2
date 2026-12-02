import { Suspense } from 'react';
import { Metadata } from 'next';
import { RefreshCw } from 'lucide-react';
import AdminPatasResultClient from './AdminPatasResultClient';

export const metadata: Metadata = {
  title: 'PATAS Time Result | Admin Trailrun Pawitra 2026',
  description:
    'Daftar hasil waktu lomba Pawitra Trail Run Section (PATAS) 2026 lengkap dengan filter kolom, pencarian berdasarkan nomor BIB, ID ITRA, dan tanggal lahir peserta.',
};

export default function AdminPatasResultPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[50vh] flex items-center justify-center p-6 text-slate-400">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <RefreshCw className="w-5 h-5 text-cyan-400 animate-spin" />
            <span>Memuat Data PATAS Time Result...</span>
          </div>
        </div>
      }
    >
      <AdminPatasResultClient />
    </Suspense>
  );
}
