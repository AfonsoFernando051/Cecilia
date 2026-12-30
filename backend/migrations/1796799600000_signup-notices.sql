-- Up Migration

-- Se quem administra a plataforma quer saber das contas novas (BR85, ADR-060). Sem linha, as duas.
CREATE TABLE signup_notice_preferences (
  user_id uuid PRIMARY KEY REFERENCES users (id),
  push_enabled boolean NOT NULL,
  email_enabled boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- De qual conta nova cada pessoa já foi avisada por push, gravado antes do envio: duas máquinas não
-- mandam o mesmo aviso. A rodada apaga as linhas antigas.
CREATE TABLE signup_notices (
  recipient_id uuid NOT NULL REFERENCES users (id),
  user_id uuid NOT NULL REFERENCES users (id),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (recipient_id, user_id)
);

CREATE INDEX signup_notices_by_user ON signup_notices (user_id);

-- O resumo de cada dia, um por pessoa.
CREATE TABLE signup_digests (
  recipient_id uuid NOT NULL REFERENCES users (id),
  day date NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (recipient_id, day)
);

-- A rodada procura as contas novas a cada minuto.
CREATE INDEX users_by_creation ON users (created_at);

-- Down Migration

DROP INDEX users_by_creation;
DROP TABLE signup_digests, signup_notices, signup_notice_preferences;
