-- Up Migration

-- Quando cada aviso sai, para a conta inteira (BR44, ADR-044). Sem linha, valem os padrões.
CREATE TABLE notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES users (id),
  setlist_enabled boolean NOT NULL,
  setlist_lead_days smallint NOT NULL CHECK (setlist_lead_days IN (1, 2, 3, 5, 7)),
  -- NULL: uma vez só.
  setlist_repeat_hours smallint CHECK (setlist_repeat_hours IN (12, 24, 48)),
  start_enabled boolean NOT NULL,
  start_lead_minutes smallint NOT NULL CHECK (start_lead_minutes IN (15, 30, 60, 120, 180, 1440)),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- O aparelho que recebe os avisos pertence à sessão que o ativou (BR45). A sessão encerrada não é
-- apagada, só marcada: a rodada dos avisos apaga as inscrições dela.
CREATE TABLE push_subscriptions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users (id),
  session_id uuid NOT NULL UNIQUE REFERENCES auth_sessions (id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('android', 'ios')),
  -- Token do FCM ou do APNs. Nunca vai para logs ou métricas.
  token text NOT NULL CHECK (char_length(token) BETWEEN 1 AND 4096),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  -- O mesmo aparelho em duas sessões receberia o aviso duas vezes.
  UNIQUE (platform, token)
);

CREATE INDEX push_subscriptions_by_user ON push_subscriptions (user_id);

-- Cada aviso enviado, gravado antes do envio: duas rodadas ou duas máquinas não mandam o mesmo
-- aviso duas vezes (ADR-044).
CREATE TABLE notification_deliveries (
  user_id uuid NOT NULL REFERENCES users (id),
  -- A ocorrência que sai da repetição sem repertório é apagada (BR43), e o registro vai junto.
  event_id uuid NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('setlist', 'start')),
  -- O instante previsto do aviso, não o do envio.
  due_at timestamptz NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, event_id, kind, due_at)
);

CREATE INDEX notification_deliveries_by_event ON notification_deliveries (event_id);

-- Down Migration

DROP TABLE notification_deliveries, push_subscriptions, notification_preferences;
