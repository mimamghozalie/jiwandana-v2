import {
  getLatberRuleLabel,
  normalizeWhatsapp,
  type LatberEventRecord,
  type LatberPricingRule,
} from '@/lib/latberPricing';

export interface LatberWaParticipant {
  nama_lengkap: string;
  nama_bib?: string | null;
  no_bib?: string | null;
  registrasi_type: string;
  jersey_type?: string | null;
  jersey_variant?: string | null;
  ukuran_jersey?: string | null;
}

export interface LatberWaPayment {
  order_id: string;
  registration_mode: 'individu' | 'bulk' | string;
  pic_name?: string | null;
  community_name?: string | null;
  participant_count?: number;
}

function formatEventDateWib(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const datePart = d.toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${datePart} • ${timePart} WIB`;
}

function formatJerseyDetail(
  p: LatberWaParticipant,
  rules: LatberPricingRule[]
): string | null {
  if (p.registrasi_type === 'latber') return null;
  const parts: string[] = [];
  if (p.jersey_type) {
    parts.push(getLatberRuleLabel(rules, 'jersey_type', p.jersey_type));
  }
  if (p.jersey_variant) {
    parts.push(String(p.jersey_variant).trim());
  }
  if (p.ukuran_jersey) {
    parts.push(String(p.ukuran_jersey).trim());
  }
  return parts.length > 0 ? parts.join(' / ') : null;
}

export function buildLatberPaidWaMessage({
  event,
  payment,
  participants,
  rules,
}: {
  event: Pick<LatberEventRecord, 'title' | 'event_date' | 'location' | 'whatsapp_group_url'>;
  payment: LatberWaPayment;
  participants: LatberWaParticipant[];
  rules: LatberPricingRule[];
}): string {
  const eventTitle = (event.title || 'Event Latber').trim();
  const formattedDate = formatEventDateWib(event.event_date);
  const location = (event.location || '').trim();
  const groupUrl = (event.whatsapp_group_url || '').trim();

  const eventInfoLines: string[] = [];
  if (formattedDate) eventInfoLines.push(`📅 ${formattedDate}`);
  if (location) eventInfoLines.push(`📍 ${location}`);

  const eventInfoBlock =
    eventInfoLines.length > 0 ? `*INFO ACARA*\n${eventInfoLines.join('\n')}` : '';

  const groupBlock = groupUrl
    ? `*GABUNG GRUP WHATSAPP*\nSilakan bergabung ke grup peserta agar tidak ketinggalan info terbaru:\n${groupUrl}`
    : '';

  const pushOptionalBlocks = (blocks: string[], includeEventInfo: boolean) => {
    if (includeEventInfo && eventInfoBlock) blocks.push(eventInfoBlock);
    if (groupBlock) blocks.push(groupBlock);
  };

  // 1. Mode Bulk / Komunitas
  if (payment.registration_mode === 'bulk') {
    const picName = (payment.pic_name || 'PIC').trim();
    const communityName = (payment.community_name || '').trim();
    const communityPart = communityName ? ` (*${communityName}*)` : '';
    const count = participants.length || payment.participant_count || 0;

    const listLines = participants.map((p, idx) => {
      const regLabel = getLatberRuleLabel(rules, 'registration', p.registrasi_type);
      const jersey = formatJerseyDetail(p, rules);
      const detail = jersey ? `${regLabel} • ${jersey}` : regLabel;
      const bibText = p.no_bib ? ` — *${p.no_bib}*` : '';
      return `${idx + 1}. ${p.nama_lengkap}${bibText} (${detail})`;
    });

    const hasAnyBib = participants.some((p) => Boolean(p.no_bib));

    const blocks = [
      `Halo Kak *${picName}*${communityPart} 👋`,
      `Pembayaran pendaftaran rombongan untuk *${eventTitle}* telah kami terima dan dinyatakan *VALID / LUNAS* ✅`,
      `• Order ID: ${payment.order_id}\n• Total Peserta: ${count} orang\n• Status: *LUNAS (Paid)*`,
      `*DAFTAR PESERTA${hasAnyBib ? ' & NO. BIB' : ''}*\n${listLines.join('\n')}`,
    ];
    pushOptionalBlocks(blocks, true);
    blocks.push(
      hasAnyBib
        ? 'Mohon teruskan info No. BIB masing-masing ke anggota rombongan. Sampai jumpa di lintasan! ⛰️🏃'
        : 'Mohon teruskan informasi ini kepada anggota rombongan. Sampai jumpa! 🙏'
    );
    blocks.push(`Salam,\n*Panitia ${eventTitle}*`);
    return blocks.join('\n\n');
  }

  // 2. Mode Individu
  const p = participants[0];
  const nama = (p?.nama_lengkap || 'Peserta').trim();
  const regType = p?.registrasi_type || 'latber';
  const regLabel = getLatberRuleLabel(rules, 'registration', regType);
  const jerseyDetail = p ? formatJerseyDetail(p, rules) : null;

  // 2a. Khusus Jersey Only (tanpa No. BIB, tetap cantumkan link grup WA)
  if (regType === 'jersey_only') {
    const detailLines = [
      `• Order ID: ${payment.order_id}`,
      `• Status: *LUNAS (Paid)*`,
      `• Paket: *${regLabel}*`,
    ];
    if (jerseyDetail) detailLines.push(`• Detail Jersey: ${jerseyDetail}`);

    const blocks = [
      `Halo *${nama}* 👋`,
      `Pembayaran pemesanan jersey *${eventTitle}* telah kami terima dan dinyatakan *VALID / LUNAS* ✅`,
      `*DETAIL PESANAN*\n${detailLines.join('\n')}`,
    ];
    pushOptionalBlocks(blocks, false);
    blocks.push(
      'Terima kasih atas dukungannya! Informasi produksi & pengiriman/pengambilan jersey akan kami kabari selanjutnya. 🙏'
    );
    blocks.push(`Salam,\n*Panitia ${eventTitle}*`);
    return blocks.join('\n\n');
  }

  // 2b. Latber / Latber + Jersey
  const noBib = (p?.no_bib || '').trim();
  const namaBib = (p?.nama_bib || '').trim();
  const detailLines = [
    `• Order ID: ${payment.order_id}`,
    `• Status: *LUNAS (Paid)*`,
  ];
  if (noBib) detailLines.push(`• No. BIB: *${noBib}*`);
  if (namaBib) detailLines.push(`• Nama di BIB: ${namaBib}`);
  detailLines.push(`• Paket: ${regLabel}`);
  if (jerseyDetail) detailLines.push(`• Jersey: ${jerseyDetail}`);

  const blocks = [
    `Halo *${nama}* 👋`,
    `Pembayaran pendaftaran Anda untuk *${eventTitle}* telah kami terima dan dinyatakan *VALID / LUNAS* ✅`,
    `*DETAIL PENDAFTARAN*\n${detailLines.join('\n')}`,
  ];
  pushOptionalBlocks(blocks, true);
  blocks.push(
    noBib
      ? `Mohon simpan pesan ini dan tunjukkan *No. BIB (${noBib})* saat pengambilan RPC / registrasi ulang di lokasi.\nSampai jumpa di lintasan! ⛰️🏃`
      : 'Mohon simpan pesan ini untuk keperluan registrasi ulang di lokasi.\nSampai jumpa di lintasan! ⛰️🏃'
  );
  blocks.push(`Salam,\n*Panitia ${eventTitle}*`);
  return blocks.join('\n\n');
}

export function buildLatberWaUrl(phoneRaw: string, message?: string): string {
  const cleanPhone = normalizeWhatsapp(phoneRaw);
  if (!cleanPhone) return '';
  if (!message) return `https://wa.me/${cleanPhone}`;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}
