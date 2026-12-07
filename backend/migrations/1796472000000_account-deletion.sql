-- Up Migration

-- Pedido de exclusão de conta (ADR-022). Dentro do prazo, entrar de novo desfaz o pedido.
CREATE TABLE account_deletions (
  user_id uuid PRIMARY KEY REFERENCES users (id),
  requested_at timestamptz NOT NULL DEFAULT now(),
  purge_after timestamptz NOT NULL,
  purged_at timestamptz
);

CREATE INDEX account_deletions_due ON account_deletions (purge_after) WHERE purged_at IS NULL;

-- Vínculo suspenso por um pedido de exclusão, a devolver se a pessoa voltar. Remover o membro
-- apaga a marca: a remoção vale mesmo que a pessoa volte.
ALTER TABLE ministry_members ADD COLUMN awaiting_return boolean NOT NULL DEFAULT false;

ALTER TABLE auth_sessions DROP CONSTRAINT auth_sessions_revoked_reason_check;
ALTER TABLE auth_sessions ADD CONSTRAINT auth_sessions_revoked_reason_check
  CHECK (revoked_reason IN ('logout', 'reuse', 'password-reset', 'account-deletion'));

-- Down Migration

UPDATE auth_sessions SET revoked_reason = 'logout' WHERE revoked_reason = 'account-deletion';
ALTER TABLE auth_sessions DROP CONSTRAINT auth_sessions_revoked_reason_check;
ALTER TABLE auth_sessions ADD CONSTRAINT auth_sessions_revoked_reason_check
  CHECK (revoked_reason IN ('logout', 'reuse', 'password-reset'));
ALTER TABLE ministry_members DROP COLUMN awaiting_return;
DROP TABLE account_deletions;
