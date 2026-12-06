-- Up Migration

-- Credenciais das contas próprias (ADR-009). A unicidade do e-mail fica aqui: contas do
-- emissor externo anterior podem repetir endereços e continuam sem credencial.
CREATE TABLE user_credentials (
  user_id uuid PRIMARY KEY REFERENCES users (id),
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  -- NULL: conta antiga vinculada, até a pessoa definir a senha pela recuperação.
  password_hash text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Uma sessão por entrada na conta. Encerrá-la invalida os tokens de acesso e de renovação.
CREATE TABLE auth_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users (id),
  -- Só em sessões por cookie: hash do token anti-CSRF.
  csrf_hash text,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  revoked_reason text CHECK (revoked_reason IN ('logout', 'reuse', 'password-reset')),
  CHECK ((revoked_at IS NULL) = (revoked_reason IS NULL))
);

CREATE INDEX auth_sessions_active_by_user ON auth_sessions (user_id) WHERE revoked_at IS NULL;

-- Cada segredo de renovação já emitido; os usados ficam para detectar reapresentação.
CREATE TABLE auth_refresh_tokens (
  token_hash text PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES auth_sessions (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  used_at timestamptz
);

CREATE INDEX auth_refresh_tokens_by_session ON auth_refresh_tokens (session_id);

CREATE TABLE password_reset_tokens (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);

CREATE INDEX password_reset_tokens_by_user ON password_reset_tokens (user_id);

-- Contadores do limite de tentativas; a chave é um hash, sem e-mail nem endereço IP.
CREATE TABLE auth_attempts (
  bucket text PRIMARY KEY,
  window_started_at timestamptz NOT NULL,
  attempts integer NOT NULL
);

-- Down Migration

DROP TABLE auth_attempts, password_reset_tokens, auth_refresh_tokens, auth_sessions,
  user_credentials;
