import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseServiceClient } from '@/lib/supabaseClient';
import { ADMIN_COOKIE_NAME, verifySessionHash } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const BUCKET_NAME = 'cms-media';
const MEDIA_FOLDER = 'latber-assets';
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
]);

async function isAuthorizedAdmin(request: NextRequest): Promise<boolean> {
  const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (!token) return false;
  return verifySessionHash(token);
}

function getSafeExtension(file: File): string {
  if (file.type === 'image/png') return 'png';
  if (file.type === 'image/webp') return 'webp';
  if (file.type === 'image/svg+xml') return 'svg';
  return 'jpg';
}

function sanitizeBaseName(rawName: string): string {
  const withoutExt = rawName.replace(/\.[^.]+$/, '');
  const slug = withoutExt
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug || 'media';
}

function isValidMediaPath(path: string): boolean {
  if (!path.startsWith(`${MEDIA_FOLDER}/`)) return false;
  if (path.includes('..') || path.includes('\\')) return false;
  const filename = path.slice(MEDIA_FOLDER.length + 1);
  return filename.length > 0 && !filename.includes('/');
}

export async function GET(request: NextRequest) {
  try {
    if (!(await isAuthorizedAdmin(request))) {
      return NextResponse.json({ success: false, message: 'Unauthorized.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim().toLowerCase();
    const sort = searchParams.get('sort') || 'newest';

    const supabase = getSupabaseServiceClient();
    const { data, error } = await supabase.storage.from(BUCKET_NAME).list(MEDIA_FOLDER, {
      limit: 500,
      sortBy: { column: 'updated_at', order: 'desc' },
    });

    if (error) {
      return NextResponse.json(
        {
          success: false,
          message:
            error.message ||
            'Gagal memuat daftar media. Pastikan bucket "cms-media" sudah dibuat lewat migrasi SQL.',
        },
        { status: 500 }
      );
    }

    let items = (data || [])
      .filter((item) => item.name && item.name !== '.emptyFolderPlaceholder' && item.id !== null)
      .map((item) => {
        const path = `${MEDIA_FOLDER}/${item.name}`;
        const { data: pub } = supabase.storage.from(BUCKET_NAME).getPublicUrl(path);
        const meta = (item.metadata || {}) as Record<string, any>;
        return {
          id: item.id || path,
          name: item.name,
          path,
          folder: MEDIA_FOLDER,
          url: pub.publicUrl,
          size: Number(meta.size) || 0,
          mimeType: String(meta.mimetype || ''),
          updatedAt: item.updated_at || item.created_at || null,
        };
      });

    if (q) {
      items = items.filter((item) => item.name.toLowerCase().includes(q));
    }

    if (sort === 'name') {
      items.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === 'size') {
      items.sort((a, b) => b.size - a.size);
    } else if (sort === 'oldest') {
      items.sort((a, b) => {
        const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        return ta - tb;
      });
    } else {
      items.sort((a, b) => {
        const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        return tb - ta;
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        bucket: BUCKET_NAME,
        folder: MEDIA_FOLDER,
        items,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Gagal memuat Media Library.' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    if (!(await isAuthorizedAdmin(request))) {
      return NextResponse.json({ success: false, message: 'Unauthorized.' }, { status: 401 });
    }

    const formData = await request.formData();
    const collectedFiles: File[] = [];
    for (const entry of formData.getAll('files')) {
      if (entry instanceof File) collectedFiles.push(entry);
    }
    const singleFile = formData.get('file');
    if (singleFile instanceof File) collectedFiles.push(singleFile);

    if (collectedFiles.length === 0) {
      return NextResponse.json(
        { success: false, message: 'Pilih minimal 1 file gambar untuk diunggah.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServiceClient();
    const uploaded: any[] = [];
    const errors: string[] = [];

    for (const file of collectedFiles) {
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        errors.push(`"${file.name}": format harus PNG, JPG, WebP, atau SVG.`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE) {
        errors.push(`"${file.name}": ukuran melebihi batas maksimal 5 MB.`);
        continue;
      }

      const ext = getSafeExtension(file);
      const base = sanitizeBaseName(file.name);
      const rand = Math.random().toString(36).slice(2, 6);
      const fileName = `${base}-${Date.now()}-${rand}.${ext}`;
      const path = `${MEDIA_FOLDER}/${fileName}`;
      const bytes = new Uint8Array(await file.arrayBuffer());

      const { error: uploadErr } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(path, bytes, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadErr) {
        errors.push(`"${file.name}": ${uploadErr.message}`);
        continue;
      }

      const { data: pub } = supabase.storage.from(BUCKET_NAME).getPublicUrl(path);
      uploaded.push({
        id: path,
        name: fileName,
        path,
        folder: MEDIA_FOLDER,
        url: pub.publicUrl,
        size: file.size,
        mimeType: file.type,
        updatedAt: new Date().toISOString(),
      });
    }

    if (uploaded.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: errors.join(' ') || 'Seluruh file gagal diunggah.',
          errors,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        errors.length > 0
          ? `${uploaded.length} file terunggah, ${errors.length} gagal.`
          : `${uploaded.length} file berhasil diunggah ke ${MEDIA_FOLDER}.`,
      data: { uploaded, errors },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Gagal mengunggah file media.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    if (!(await isAuthorizedAdmin(request))) {
      return NextResponse.json({ success: false, message: 'Unauthorized.' }, { status: 401 });
    }

    const body = await request.json();
    const path = String(body?.path || '').trim();
    if (!isValidMediaPath(path)) {
      return NextResponse.json(
        { success: false, message: 'Path file tidak valid.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServiceClient();
    const { error } = await supabase.storage.from(BUCKET_NAME).remove([path]);
    if (error) {
      return NextResponse.json(
        { success: false, message: error.message || 'Gagal menghapus file.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'File berhasil dihapus.',
      data: { path },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err.message || 'Gagal menghapus file media.' },
      { status: 500 }
    );
  }
}
