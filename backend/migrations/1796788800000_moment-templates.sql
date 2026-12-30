-- Up Migration

-- Templates de momentos (BR73, ADR-059): da conta, não do ministério. O evento que usou um copiou
-- os nomes e não aponta para cá.
CREATE TABLE moment_templates (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES users (id),
  type text NOT NULL CHECK (type IN ('retreat', 'wedding')),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  description text NOT NULL CHECK (char_length(description) <= 200),
  moments text[] NOT NULL
    CHECK (cardinality(moments) BETWEEN 1 AND 40 AND array_position(moments, NULL) IS NULL),
  revision integer NOT NULL DEFAULT 1 CHECK (revision >= 1),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);

CREATE INDEX moment_templates_of_owner ON moment_templates (owner_id, updated_at DESC);

-- Down Migration

DROP TABLE moment_templates;
