-- Up Migration

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_issuer text NOT NULL,
  auth_subject text NOT NULL,
  display_name text NOT NULL,
  email text NOT NULL,
  is_moderator boolean NOT NULL DEFAULT false,
  UNIQUE (auth_issuer, auth_subject)
);

CREATE TABLE ministries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  community text NOT NULL CHECK (char_length(community) <= 160),
  created_by uuid NOT NULL REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE ministry_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ministry_id uuid NOT NULL REFERENCES ministries (id),
  name text NOT NULL,
  UNIQUE (ministry_id, id),
  UNIQUE (ministry_id, name)
);

CREATE TABLE role_permissions (
  role_id uuid NOT NULL REFERENCES ministry_roles (id),
  capability text NOT NULL CHECK (
    capability IN ('manage_members', 'manage_events', 'manage_setlists', 'publish_setlists')
  ),
  PRIMARY KEY (role_id, capability)
);

CREATE TABLE ministry_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ministry_id uuid NOT NULL REFERENCES ministries (id),
  user_id uuid NOT NULL REFERENCES users (id),
  role_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  FOREIGN KEY (ministry_id, role_id) REFERENCES ministry_roles (ministry_id, id),
  UNIQUE (ministry_id, user_id)
);

CREATE INDEX ministry_members_active_by_user ON ministry_members (user_id) WHERE status = 'active';

-- Down Migration

DROP TABLE ministry_members, role_permissions, ministry_roles, ministries, users;
