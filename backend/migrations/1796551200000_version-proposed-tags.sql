-- Up Migration

-- Momentos, tempos litúrgicos e categorias propostos junto com uma nova versão (BR21, ADR-039).
-- Ficam na versão, que é imutável, e só passam para a música quando a moderação aprova. Os três
-- vêm juntos ou nenhum: a proposta substitui as marcações inteiras. Os limites são os de `songs`.
ALTER TABLE song_versions
  ADD COLUMN proposed_moments text[] CHECK (
    proposed_moments <@ ARRAY['entrance', 'penitential', 'gloria', 'psalm', 'gospel_acclamation',
                              'offertory', 'holy', 'amen', 'lamb_of_god', 'communion',
                              'thanksgiving', 'final']
  ),
  ADD COLUMN proposed_seasons text[] CHECK (
    proposed_seasons <@ ARRAY['advent', 'christmas', 'ordinary', 'lent', 'triduum', 'easter']
  ),
  ADD COLUMN proposed_themes text[] CHECK (
    proposed_themes <@ ARRAY['mass', 'animation', 'adoration', 'moments', 'holy_spirit',
                             'our_lady', 'fellowship']
  ),
  ADD CONSTRAINT song_versions_proposed_tags_together_check CHECK (
    (proposed_moments IS NULL) = (proposed_seasons IS NULL)
    AND (proposed_moments IS NULL) = (proposed_themes IS NULL)
  ),
  -- Momento e tempo só na música da missa (BR23); Resenha/Fraternidade é exclusiva (BR29).
  ADD CONSTRAINT song_versions_proposed_mass_only_check CHECK (
    'mass' = ANY (proposed_themes)
    OR (cardinality(proposed_moments) = 0 AND cardinality(proposed_seasons) = 0)
  ),
  ADD CONSTRAINT song_versions_proposed_fellowship_exclusive_check CHECK (
    NOT ('fellowship' = ANY (proposed_themes)) OR proposed_themes = ARRAY['fellowship']
  );

-- Down Migration

ALTER TABLE song_versions
  DROP COLUMN proposed_moments,
  DROP COLUMN proposed_seasons,
  DROP COLUMN proposed_themes;
