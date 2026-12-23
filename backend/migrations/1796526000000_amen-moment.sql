-- Up Migration

-- O Amém da oração eucarística passa a ser um momento da missa, entre o Santo e o Cordeiro de Deus.
ALTER TABLE songs DROP CONSTRAINT songs_moments_check;
ALTER TABLE songs ADD CONSTRAINT songs_moments_check CHECK (
  moments <@ ARRAY['entrance', 'penitential', 'gloria', 'psalm', 'gospel_acclamation',
                   'offertory', 'holy', 'amen', 'lamb_of_god', 'communion', 'thanksgiving', 'final']
);

-- Down Migration

-- O retorno tira o Amém das músicas marcadas, para que a regra anterior volte a valer.
UPDATE songs SET moments = array_remove(moments, 'amen') WHERE 'amen' = ANY (moments);
ALTER TABLE songs DROP CONSTRAINT songs_moments_check;
ALTER TABLE songs ADD CONSTRAINT songs_moments_check CHECK (
  moments <@ ARRAY['entrance', 'penitential', 'gloria', 'psalm', 'gospel_acclamation',
                   'offertory', 'holy', 'lamb_of_god', 'communion', 'thanksgiving', 'final']
);
