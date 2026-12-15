import { Suspense } from 'react';
import { Metadata } from 'next';
import { RefreshCw } from 'lucide-react';
import AdminLatberListClient from './AdminLatberListClient';

export const metadata: Metadata = {
  title: 'Kelola Latber (CMS) | Jiwandana Admin',
  description: 'Kelola seri event Multi-Latber, aturan biaya dinamis, pendaftaran komunitas bulk Excel, dan verifikasi bukti transfer.',
};

export default function AdminLatberPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[50vh] flex items-center justify-center p-6 text-slate-400">
          <RefreshCw className="w-5 h-5 text-[#e9c176] animate-spin mr-2" />
          <span className="text-sm font-semibold">Memuat CMS Latber...</span>
        </div>
      }
    >
      <AdminLatberListClient />
    </Suspense>
  );
}
