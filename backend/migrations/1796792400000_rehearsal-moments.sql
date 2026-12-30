-- Up Migration

-- O ensaio escolhe como se divide (BR76, ADR-059). A revisão guarda a escolha com que saiu.
ALTER TABLE setlists
  ADD COLUMN moments_type text CHECK (moments_type IN ('mass', 'retreat', 'wedding'));
ALTER TABLE setlist_revisions
  ADD COLUMN moments_type text CHECK (moments_type IN ('mass', 'retreat', 'wedding'));

-- O template de missa guarda os códigos dos momentos do rito, para usar no ensaio (BR73).
ALTER TABLE moment_templates DROP CONSTRAINT moment_templates_type_check;
ALTER TABLE moment_templates
  ADD CONSTRAINT moment_templates_type_check CHECK (type IN ('mass', 'retreat', 'wedding'));

-- Down Migration

-- O retorno perde os templates de missa e a divisão dos ensaios; as músicas ficam. Sem o tipo, um
-- nome de momento seria recusado no ensaio.
DELETE FROM moment_templates WHERE type = 'mass';
ALTER TABLE moment_templates DROP CONSTRAINT moment_templates_type_check;
ALTER TABLE moment_templates
  ADD CONSTRAINT moment_templates_type_check CHECK (type IN ('retreat', 'wedding'));
UPDATE setlist_draft_items i SET moment_name = NULL
FROM setlists s WHERE s.event_id = i.event_id AND s.moments_type IS NOT NULL;
UPDATE setlists SET draft_moments = '{}' WHERE moments_type IS NOT NULL;
ALTER TABLE setlist_revisions DROP COLUMN moments_type;
ALTER TABLE setlists DROP COLUMN moments_type;
