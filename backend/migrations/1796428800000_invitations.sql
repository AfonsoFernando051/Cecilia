-- Up Migration

CREATE TABLE invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ministry_id uuid NOT NULL REFERENCES ministries (id),
  role_id uuid NOT NULL,
  -- SHA-256 do código; o código em si nunca é gravado (BR13).
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'revoked')),
  expires_at timestamptz NOT NULL,
  created_by uuid NOT NULL REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  accepted_by uuid REFERENCES users (id),
  accepted_at timestamptz,
  FOREIGN KEY (ministry_id, role_id) REFERENCES ministry_roles (ministry_id, id),
  CHECK ((status = 'accepted') = (accepted_by IS NOT NULL AND accepted_at IS NOT NULL))
);

CREATE INDEX invitations_by_ministry ON invitations (ministry_id, created_at);

-- Down Migration

DROP TABLE invitations;
