-- ==============================================================================
-- Query Penambahan 9 Peserta 12K ke public.patas_time_result
-- Serta Hitung Ulang rank & gender_rank
-- ==============================================================================

INSERT INTO public.patas_time_result (no_bib, nama, kategori, gender, "time", status)
VALUES
  ('M-120306', 'Jeffry fiter istiyar', '12K', 'Laki-laki', '7:55:51.6', 'Finished'),
  ('F-88889', 'Lely Miftahulkhasanah', '12K', 'Perempuan', '7:55:51.5', 'Finished'),
  ('M-120307', 'Faradiansyah Ezhi Pratama', '12K', 'Laki-laki', '7:55:51.5', 'Finished'),
  ('M-120308', 'BHIMA RIZQI KURNIAWAN', '12K', 'Laki-laki', '7:46:38.5', 'Finished'),
  ('M-120309', 'Miftachul ilmi', '12K', 'Laki-laki', '7:46:38.2', 'Finished'),
  ('M-120310', 'Satrio wibi Sono', '12K', 'Laki-laki', '7:46:38.0', 'Finished'),
  ('M-120311', 'ARYA ISLAMI SANTOSO', '12K', 'Laki-laki', '7:46:38.9', 'Finished'),
  ('M-120312', 'Denis Erdo Tri Wibowo', '12K', 'Laki-laki', '7:44:02.02', 'Finished'),
  ('M-120313', 'JUNDI AL-ALI UBAIDILLAH', '12K', 'Laki-laki', '7:42:58.9', 'Finished')
ON CONFLICT (no_bib) DO UPDATE SET
  nama = EXCLUDED.nama,
  kategori = EXCLUDED.kategori,
  gender = EXCLUDED.gender,
  "time" = EXCLUDED."time",
  status = EXCLUDED.status;

-- Hitung ulang rank & gender_rank seluruh kategori
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY kategori
      ORDER BY
        TRIM("time")::interval ASC,
        UPPER(TRIM(COALESCE(no_bib, ''))) ASC
    ) AS calc_rank,
    ROW_NUMBER() OVER (
      PARTITION BY
        kategori,
        CASE WHEN UPPER(TRIM(COALESCE(no_bib, ''))) LIKE 'F-%' THEN 'F' ELSE 'M' END
      ORDER BY
        TRIM("time")::interval ASC,
        UPPER(TRIM(COALESCE(no_bib, ''))) ASC
    ) AS calc_gender_rank
  FROM public.patas_time_result
  WHERE status = 'Finished'
    AND "time" IS NOT NULL
    AND TRIM("time") <> ''
)
UPDATE public.patas_time_result AS p
SET
  rank = r.calc_rank,
  gender_rank = r.calc_gender_rank
FROM ranked AS r
WHERE p.id = r.id;
