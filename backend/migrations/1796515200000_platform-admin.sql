-- Up Migration

-- Administrador da plataforma: concede e retira os papéis globais (BR24, ADR-031).
ALTER TABLE users ADD COLUMN is_admin boolean NOT NULL DEFAULT false;

-- Quem mudou o papel de quem, e quando.
CREATE TABLE platform_role_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES users (id),
  target_id uuid NOT NULL REFERENCES users (id),
  role text NOT NULL CHECK (role IN ('admin', 'moderator')),
  granted boolean NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- Down Migration

DROP TABLE platform_role_changes;
ALTER TABLE users DROP COLUMN is_admin;
