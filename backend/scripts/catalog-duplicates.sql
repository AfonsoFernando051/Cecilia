-- DEM-057. Somente contagens, sem nomes, letras, identificadores ou alteração do catálogo.
WITH normalized AS (
  SELECT trim(regexp_replace(regexp_replace(lower(normalize(title, NFD)), U&'[\0300-\036F]', '', 'g'), '[[:space:]]+', ' ', 'g')) AS title_key,
         trim(regexp_replace(regexp_replace(lower(normalize(artist, NFD)), U&'[\0300-\036F]', '', 'g'), '[[:space:]]+', ' ', 'g')) AS artist_key
  FROM songs WHERE status = 'published'
), groups_by_song AS (
  SELECT count(*) AS copies FROM normalized GROUP BY title_key, artist_key
)
SELECT coalesce(sum(copies), 0)::int AS published,
       count(*) FILTER (WHERE copies > 1)::int AS duplicate_groups,
       coalesce(sum(copies) FILTER (WHERE copies > 1), 0)::int AS affected,
       coalesce(max(copies) FILTER (WHERE copies > 1), 0)::int AS largest_group
FROM groups_by_song;
