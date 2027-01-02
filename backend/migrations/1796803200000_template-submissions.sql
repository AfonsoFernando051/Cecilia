-- Up Migration

-- Cópias de templates enviadas para todos usarem (BR78, ADR-059). A aprovada fica quando a conta
-- do autor é eliminada, já sem o template de origem, que diz quem é o autor (ADR-022). Excluir o
-- template leva junto os envios.
CREATE TABLE moment_template_submissions (
  id uuid PRIMARY KEY,
  template_id uuid REFERENCES moment_templates (id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('mass', 'retreat', 'wedding')),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  description text NOT NULL CHECK (char_length(description) <= 200),
  moments text[] NOT NULL
    CHECK (cardinality(moments) BETWEEN 1 AND 40 AND array_position(moments, NULL) IS NULL),
  status text NOT NULL CHECK (status IN (
    'pending', 'approved', 'rejected', 'cancelled', 'withdrawn', 'replaced', 'taken-down'
  )),
  -- O que a moderação escreveu ao recusar ou tirar do ar; o autor lê.
  reason text CHECK (char_length(trim(reason)) BETWEEN 1 AND 1000),
  submitted_at timestamptz NOT NULL,
  CHECK ((reason IS NOT NULL) = (status IN ('rejected', 'taken-down'))),
  CHECK (template_id IS NOT NULL OR status IN ('approved', 'taken-down'))
);

-- No máximo um envio em análise e um aprovado por template.
CREATE UNIQUE INDEX moment_template_submissions_pending
  ON moment_template_submissions (template_id) WHERE status = 'pending';
CREATE UNIQUE INDEX moment_template_submissions_approved
  ON moment_template_submissions (template_id) WHERE status = 'approved';
CREATE INDEX moment_template_submissions_of_template
  ON moment_template_submissions (template_id, submitted_at DESC);

-- A auditoria é de uma música ou de um envio de template. Sem chave estrangeira no envio: o
-- registro da decisão continua depois que o autor exclui o template.
ALTER TABLE audit_events ALTER COLUMN song_id DROP NOT NULL;
ALTER TABLE audit_events ADD COLUMN template_submission_id uuid;
ALTER TABLE audit_events DROP CONSTRAINT audit_events_action_check;
ALTER TABLE audit_events ADD CONSTRAINT audit_events_action_check CHECK (
  CASE
    WHEN action IN ('template-approved', 'template-rejected', 'template-taken-down')
      THEN template_submission_id IS NOT NULL AND song_id IS NULL AND version_id IS NULL
    WHEN action IN (
      'version-approved', 'version-rejected', 'song-taken-down', 'reports-dismissed',
      'links-changed', 'tags-changed'
    ) THEN song_id IS NOT NULL AND template_submission_id IS NULL
    ELSE false
  END
);

-- Down Migration

-- O retorno perde os templates compartilhados e as decisões sobre eles; os das contas ficam.
DELETE FROM audit_events WHERE template_submission_id IS NOT NULL;
ALTER TABLE audit_events DROP CONSTRAINT audit_events_action_check;
ALTER TABLE audit_events ADD CONSTRAINT audit_events_action_check CHECK (
  action IN (
    'version-approved', 'version-rejected', 'song-taken-down', 'reports-dismissed',
    'links-changed', 'tags-changed'
  )
);
ALTER TABLE audit_events DROP COLUMN template_submission_id;
ALTER TABLE audit_events ALTER COLUMN song_id SET NOT NULL;
DROP TABLE moment_template_submissions;
