import { Suspense } from 'react';
import { Metadata } from 'next';
import { RefreshCw } from 'lucide-react';
import LatberRegisterClient from './LatberRegisterClient';

export const metadata: Metadata = {
  title: 'Daftar Latber & Jersey | Jiwandana',
  description: 'Form pendaftaran Latber Jiwandana secara individu atau komunitas/bulk minimal 5 peserta via Excel.',
};

export default async function LatberRegisterPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f8f8f8] pt-16 flex items-start justify-center p-6 text-slate-600">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <RefreshCw className="w-5 h-5 text-[#C9A227] animate-spin" />
            <span>Memuat Form Pendaftaran Latber...</span>
          </div>
        </div>
      }
    >
      <LatberRegisterClient slug={slug} />
    </Suspense>
  );
}
