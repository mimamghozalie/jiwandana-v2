-- ==============================================================================
-- Query Refactor & Update Tabel public.patas_time_result
-- 1. Menambahkan kolom gender, rank, dan gender_rank jika belum ada
-- 2. Refactor nilai kategori agar seragam huruf kapital (7k -> 7K, 12k -> 12K)
-- 3. Mengisi gender, rank, dan gender_rank berdasarkan status 'Finished' & "time"
-- ==============================================================================

-- 1. Tambahkan kolom gender, rank, dan gender_rank jika belum ada
ALTER TABLE public.patas_time_result
  ADD COLUMN IF NOT EXISTS gender text NULL,
  ADD COLUMN IF NOT EXISTS rank integer NULL,
  ADD COLUMN IF NOT EXISTS gender_rank integer NULL;

-- 2. Refactor kategori menjadi huruf kapital ('7K' / '12K'), isi gender, dan reset rank
UPDATE public.patas_time_result
SET
  kategori = CASE
    WHEN UPPER(TRIM(COALESCE(kategori, ''))) LIKE '%12%' THEN '12K'
    WHEN UPPER(TRIM(COALESCE(kategori, ''))) LIKE '%7%' THEN '7K'
    ELSE UPPER(TRIM(COALESCE(kategori, '')))
  END,
  gender = CASE
    WHEN UPPER(TRIM(COALESCE(no_bib, ''))) LIKE 'F-%' THEN 'Perempuan'
    ELSE 'Laki-laki'
  END,
  rank = NULL,
  gender_rank = NULL;

-- 3. Hitung dan update rank & gender_rank per kategori ('7K' dan '12K') untuk status 'Finished'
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

-- 4. Cek hasil refactor kategori & peringkat (Top 20 per kategori)
SELECT no_bib, nama, kategori, gender, "time", status, rank, gender_rank
FROM public.patas_time_result
WHERE status = 'Finished'
ORDER BY kategori ASC, rank ASC
LIMIT 20;
