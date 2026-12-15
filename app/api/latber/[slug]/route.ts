import { NextRequest, NextResponse } from 'next/server';
import {
  fetchLatberEventBySlug,
  getLatberQuotaSnapshot,
  isEventRegistrationCurrentlyOpen,
  isMigrationMissingError,
} from '@/lib/latberServer';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const { event, rules, error } = await fetchLatberEventBySlug(slug);

    if (error) {
      if (isMigrationMissingError(error)) {
        return NextResponse.json(
          {
            success: false,
            needMigration: true,
            message:
              'Tabel Latber belum dibuat. Jalankan supabase/migrations/create_latber_cms_tables.sql terlebih dahulu.',
          },
          { status: 500 }
        );
      }
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    if (!event) {
      return NextResponse.json(
        { success: false, message: 'Event Latber tidak ditemukan atau tidak aktif.' },
        { status: 404 }
      );
    }

    const quota = await getLatberQuotaSnapshot(event);
    const registration_status = isEventRegistrationCurrentlyOpen(event);

    return NextResponse.json({
      success: true,
      data: {
        event,
        rules,
        quota,
        registration_status,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Gagal memuat detail Latber.' },
      { status: 500 }
    );
  }
}
