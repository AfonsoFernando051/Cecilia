-- Up Migration

-- Espaço pessoal (ADR-028): um ministério de uma só pessoa, no máximo um por conta.
ALTER TABLE ministries
  ADD COLUMN kind text NOT NULL DEFAULT 'group' CHECK (kind IN ('group', 'personal'));

CREATE UNIQUE INDEX ministries_one_personal_space ON ministries (created_by)
  WHERE kind = 'personal';

-- Down Migration

-- Os espaços pessoais viram ministérios comuns de uma pessoa; nada é apagado.
DROP INDEX ministries_one_personal_space;
ALTER TABLE ministries DROP COLUMN kind;
