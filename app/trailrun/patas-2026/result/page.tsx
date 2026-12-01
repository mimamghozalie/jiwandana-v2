import { Suspense } from 'react';
import { Metadata } from 'next';
import PatasResultClient from './PatasResultClient';
import { RefreshCw } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Official Race Result & Piagam | PATAS 2026 Pawitra Trail Run',
  description:
    'Lihat hasil resmi lomba lari, catatan waktu finish, peringkat, dan unduh piagam penghargaan Pawitra Trail Run Section (PATAS) 2026.',
};

export default function PatasResultPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[85vh] bg-[#f8f8f8] pt-28 sm:pt-32 pb-16 flex items-center justify-center p-6 text-slate-600">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <RefreshCw className="w-5 h-5 text-[#C9A227] animate-spin" />
            <span>Memuat Hasil Resmi Lomba...</span>
          </div>
        </div>
      }
    >
      <PatasResultClient />
    </Suspense>
  );
}
