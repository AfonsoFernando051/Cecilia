-- Up Migration

CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ministry_id uuid NOT NULL REFERENCES ministries (id),
  type text NOT NULL CHECK (type IN ('mass', 'rehearsal')),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  starts_at timestamptz NOT NULL,
  -- Fuso IANA do local; a data local do evento é calculada a partir dele (BR15).
  timezone text NOT NULL CHECK (char_length(timezone) BETWEEN 1 AND 64),
  location text NOT NULL CHECK (char_length(trim(location)) BETWEEN 1 AND 200),
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'cancelled')),
  -- Avança a cada mudança; é o ETag usado em If-Match.
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by uuid NOT NULL REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX events_by_ministry_start ON events (ministry_id, starts_at);

-- Down Migration

DROP TABLE events;
