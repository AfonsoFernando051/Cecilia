-- Up Migration

-- A nota mais grave e a mais aguda da melodia, em MIDI, no tom original da versão (BR54). São
-- opcionais e vêm juntas. A versão é imutável (BR06): mudar as notas é propor outra versão.
ALTER TABLE song_versions
  ADD COLUMN melody_lowest smallint CHECK (melody_lowest BETWEEN 36 AND 88),
  ADD COLUMN melody_highest smallint CHECK (melody_highest BETWEEN 36 AND 88),
  ADD CONSTRAINT song_versions_melody_together_check CHECK (
    (melody_lowest IS NULL) = (melody_highest IS NULL)
  ),
  ADD CONSTRAINT song_versions_melody_width_check CHECK (
    melody_highest - melody_lowest BETWEEN 0 AND 36
  );

-- Down Migration

ALTER TABLE song_versions
  DROP COLUMN melody_lowest,
  DROP COLUMN melody_highest;
