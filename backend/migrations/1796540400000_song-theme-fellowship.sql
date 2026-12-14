-- Up Migration

-- A categoria "Resenha/Fraternidade" (BR29) reúne as músicas de fora da liturgia, como MPB, rock e
-- pop. É exclusiva: a música que a tem não tem outra categoria, momento nem tempo litúrgico, e por
-- isso nenhuma busca por outra categoria a encontra. O banco garante o que o servidor já aplica.
ALTER TABLE songs DROP CONSTRAINT songs_themes_check;
ALTER TABLE songs
  ADD CONSTRAINT songs_themes_check CHECK (
    themes <@ ARRAY['mass', 'animation', 'adoration', 'moments', 'holy_spirit', 'our_lady', 'fellowship']
  );
ALTER TABLE songs
  ADD CONSTRAINT songs_fellowship_exclusive_check CHECK (
    NOT ('fellowship' = ANY (themes))
    OR (themes = ARRAY['fellowship'] AND cardinality(moments) = 0 AND cardinality(seasons) = 0)
  );

-- Down Migration

ALTER TABLE songs DROP CONSTRAINT songs_fellowship_exclusive_check;
UPDATE songs SET themes = array_remove(themes, 'fellowship');
ALTER TABLE songs DROP CONSTRAINT songs_themes_check;
ALTER TABLE songs
  ADD CONSTRAINT songs_themes_check CHECK (
    themes <@ ARRAY['mass', 'animation', 'adoration', 'moments', 'holy_spirit', 'our_lady']
  );
