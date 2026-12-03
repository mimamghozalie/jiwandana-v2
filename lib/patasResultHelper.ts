export type PatasCotState = 'within_cot' | 'over_cot' | 'dnf' | 'unknown';

export interface PatasCotEvaluation {
  kategoriLabel: '7K' | '12K';
  cotHours: 5 | 8;
  cotLabel: '5 JAM' | '8 JAM';
  cotLimitTime: '5:00:00' | '8:00:00';
  state: PatasCotState;
  statusBadge: 'Masuk COT' | 'COT' | 'DNF' | '-';
  diffTime: string | null; // e.g. "-2:21:09" or "+0:12:30"
  diffReadable: string | null; // e.g. "2 jam 21 menit 9 detik"
  description: string;
}

export function parsePatasTimeToMs(timeStr: string | null | undefined): number | null {
  if (!timeStr) return null;
  const clean = timeStr.trim();
  if (!clean) return null;

  const [hms, frac = ''] = clean.split('.');
  const parts = hms.split(':').map((n) => Number(n));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return null;

  let totalSeconds = 0;
  if (parts.length === 3) {
    const [h, m, s] = parts;
    totalSeconds = h * 3600 + m * 60 + s;
  } else if (parts.length === 2) {
    const [m, s] = parts;
    totalSeconds = m * 60 + s;
  } else {
    return null;
  }

  const msFrac = frac ? Number(frac.padEnd(3, '0').slice(0, 3)) : 0;
  if (Number.isNaN(msFrac)) return null;

  return totalSeconds * 1000 + msFrac;
}

function formatDurationParts(absMs: number): { hms: string; readable: string } {
  const safeMs = Math.max(0, Math.round(absMs));
  const hours = Math.floor(safeMs / 3_600_000);
  const mins = Math.floor((safeMs % 3_600_000) / 60_000);
  const secs = Math.floor((safeMs % 60_000) / 1000);
  const remMs = safeMs % 1000;

  const pad2 = (n: number) => String(n).padStart(2, '0');
  const fracSuffix = remMs > 0 ? `.${String(remMs).padStart(3, '0').replace(/0+$/, '')}` : '';
  const hms = `${hours}:${pad2(mins)}:${pad2(secs)}${fracSuffix}`;

  const segments: string[] = [];
  if (hours > 0) segments.push(`${hours} jam`);
  if (mins > 0) segments.push(`${mins} menit`);
  if (secs > 0 || fracSuffix) {
    segments.push(`${secs}${fracSuffix} detik`);
  }
  if (segments.length === 0) segments.push('0 detik');

  return { hms, readable: segments.join(' ') };
}

/**
 * Mengevaluasi catatan waktu terhadap batas Cut Off Time (COT):
 * - Kategori 7K  -> 5 JAM (5:00:00)
 * - Kategori 12K -> 8 JAM (8:00:00)
 */
export function evaluatePatasCot(
  kategori: string | null | undefined,
  time: string | null | undefined,
  status: string | null | undefined
): PatasCotEvaluation {
  const is12K = (kategori || '').toUpperCase().includes('12');
  const kategoriLabel: '7K' | '12K' = is12K ? '12K' : '7K';
  const cotHours: 5 | 8 = is12K ? 8 : 5;
  const cotLabel: '5 JAM' | '8 JAM' = is12K ? '8 JAM' : '5 JAM';
  const cotLimitTime: '5:00:00' | '8:00:00' = is12K ? '8:00:00' : '5:00:00';
  const cotMs = cotHours * 3_600_000;

  const parsedMs = parsePatasTimeToMs(time);
  const cleanStatus = (status || '').trim();

  if (parsedMs !== null) {
    const rawDiffMs = parsedMs - cotMs;
    const isOver = rawDiffMs > 0 || cleanStatus === 'Over COT';
    const { hms, readable } = formatDurationParts(Math.abs(rawDiffMs));

    if (rawDiffMs > 0) {
      return {
        kategoriLabel,
        cotHours,
        cotLabel,
        cotLimitTime,
        state: 'over_cot',
        statusBadge: 'COT',
        diffTime: `+${hms}`,
        diffReadable: readable,
        description: `Melewati batas ${cotLabel} (${cotLimitTime}) sebesar +${hms}`,
      };
    }

    if (isOver) {
      return {
        kategoriLabel,
        cotHours,
        cotLabel,
        cotLimitTime,
        state: 'over_cot',
        statusBadge: 'COT',
        diffTime: rawDiffMs === 0 ? '0:00:00' : `-${hms}`,
        diffReadable: readable,
        description: `Tercatat Over COT pada batas ${cotLabel}`,
      };
    }

    return {
      kategoriLabel,
      cotHours,
      cotLabel,
      cotLimitTime,
      state: 'within_cot',
      statusBadge: 'Masuk COT',
      diffTime: rawDiffMs === 0 ? '0:00:00' : `-${hms}`,
      diffReadable: readable,
      description:
        rawDiffMs === 0
          ? `Tepat pada batas waktu ${cotLabel}`
          : `Lebih cepat ${readable} dari batas ${cotLabel}`,
    };
  }

  if (cleanStatus === 'Over COT') {
    return {
      kategoriLabel,
      cotHours,
      cotLabel,
      cotLimitTime,
      state: 'over_cot',
      statusBadge: 'COT',
      diffTime: null,
      diffReadable: null,
      description: `Melebihi batas waktu ${cotLabel} (${cotLimitTime})`,
    };
  }

  if (cleanStatus === 'DNF') {
    return {
      kategoriLabel,
      cotHours,
      cotLabel,
      cotLimitTime,
      state: 'dnf',
      statusBadge: 'DNF',
      diffTime: null,
      diffReadable: null,
      description: `Tidak finish (batas kategori ${cotLabel})`,
    };
  }

  return {
    kategoriLabel,
    cotHours,
    cotLabel,
    cotLimitTime,
    state: 'unknown',
    statusBadge: '-',
    diffTime: null,
    diffReadable: null,
    description: `Batas waktu kategori ${cotLabel} (${cotLimitTime})`,
  };
}
