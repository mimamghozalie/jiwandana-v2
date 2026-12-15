import { Suspense } from 'react';
import { Metadata } from 'next';
import { RefreshCw } from 'lucide-react';
import AdminLatberDetailClient from './AdminLatberDetailClient';

export const metadata: Metadata = {
  title: 'Pengaturan Latber & Biaya Dinamis | Jiwandana Admin',
  description: 'Kelola info event Latber, editor aturan biaya dinamis, verifikasi bukti transfer, dan rekap PO jersey.',
};

export default async function AdminLatberDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense
      fallback={
        <div className="min-h-[50vh] flex items-center justify-center p-6 text-slate-400">
          <RefreshCw className="w-5 h-5 text-[#e9c176] animate-spin mr-2" />
          <span className="text-sm font-semibold">Memuat Detail Latber...</span>
        </div>
      }
    >
      <AdminLatberDetailClient eventId={id} />
    </Suspense>
  );
}
