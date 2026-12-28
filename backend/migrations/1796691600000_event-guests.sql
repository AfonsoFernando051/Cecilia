-- Up Migration

-- Convites para tocar num evento, por link, e quem aceitou (BR62, ADR-055). O convidado não entra
-- no ministério: `event_guests` é a única autorização dele, e só para ler este evento.
-- `series_id` é a primeira data do evento: o repertório é um só para todas (BR39).
-- `ministry_id` é o ministério que convidou: se o evento muda de ministério, tudo para de valer.
CREATE TABLE event_guest_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- A data que o convite mostra.
  event_id uuid NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  series_id uuid NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  ministry_id uuid NOT NULL REFERENCES ministries (id) ON DELETE CASCADE,
  -- Como nos outros links, só o hash do código (BR13, BR40).
  code_hash text NOT NULL UNIQUE CHECK (code_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  -- O relógio, e não o início da transação: decide se o link é de antes de uma remoção.
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX event_guest_links_of_series ON event_guest_links (series_id);

CREATE TABLE event_guests (
  series_id uuid NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  ministry_id uuid NOT NULL REFERENCES ministries (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  joined_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  -- Tirado pela coordenação: só volta com um link criado depois (como no BR13).
  removed_at timestamptz,
  PRIMARY KEY (series_id, user_id)
);

CREATE INDEX event_guests_by_user ON event_guests (user_id);

-- Down Migration

DROP TABLE event_guests;
DROP TABLE event_guest_links;
