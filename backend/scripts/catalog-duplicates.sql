-- DEM-057. Somente contagens, sem nomes, letras, identificadores ou alteração do catálogo.
WITH normalized AS (
  SELECT id, trim(regexp_replace(regexp_replace(lower(normalize(title, NFD)), U&'[\0300-\036F]', '', 'g'), '[[:space:]]+', ' ', 'g')) AS title_key,
         trim(regexp_replace(regexp_replace(lower(normalize(artist, NFD)), U&'[\0300-\036F]', '', 'g'), '[[:space:]]+', ' ', 'g')) AS artist_key
  FROM songs WHERE status = 'published'
), groups_by_song AS (
  SELECT title_key, artist_key, count(*) AS copies FROM normalized GROUP BY title_key, artist_key
), comparisons AS (
  SELECT count(v.chordpro) = count(*) AS complete,
         count(DISTINCT (v.chordpro, v.original_key)) AS variants
  FROM normalized n
  JOIN groups_by_song g USING (title_key, artist_key)
  LEFT JOIN LATERAL (
    SELECT chordpro, original_key FROM song_versions
    WHERE song_id = n.id AND status = 'published' AND kind = 'complete'
    ORDER BY revision DESC LIMIT 1
  ) v ON true
  WHERE g.copies > 1
  GROUP BY title_key, artist_key
)
SELECT coalesce(sum(copies), 0)::int AS published,
       count(*) FILTER (WHERE copies > 1)::int AS duplicate_groups,
       coalesce(sum(copies) FILTER (WHERE copies > 1), 0)::int AS affected,
       coalesce(max(copies) FILTER (WHERE copies > 1), 0)::int AS largest_group,
       (SELECT count(*)::int FROM comparisons WHERE complete AND variants = 1) AS identical_groups,
       (SELECT count(*)::int FROM comparisons WHERE complete AND variants > 1) AS different_groups,
       (SELECT count(*)::int FROM comparisons WHERE NOT complete) AS incomplete_groups
FROM groups_by_song;
