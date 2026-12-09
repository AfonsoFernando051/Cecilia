-- Up Migration

-- A categoria "Missa" marca a música da missa; só ela tem momento e tempo litúrgico na busca.
ALTER TABLE songs DROP CONSTRAINT songs_themes_check;
ALTER TABLE songs
  ADD CONSTRAINT songs_themes_check CHECK (
    themes <@ ARRAY['mass', 'animation', 'adoration', 'moments', 'holy_spirit', 'our_lady']
  );

-- Quem já tem momento da liturgia é música da missa.
UPDATE songs SET themes = array_append(themes, 'mass')
  WHERE cardinality(moments) > 0 AND NOT ('mass' = ANY (themes));

-- Down Migration

UPDATE songs SET themes = array_remove(themes, 'mass');
ALTER TABLE songs DROP CONSTRAINT songs_themes_check;
ALTER TABLE songs
  ADD CONSTRAINT songs_themes_check CHECK (
    themes <@ ARRAY['animation', 'adoration', 'moments', 'holy_spirit', 'our_lady']
  );
