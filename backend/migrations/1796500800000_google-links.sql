-- Up Migration

-- O Google deixa de ser só a forma de uma conta nascer (ADR-012): qualquer conta pode ter
-- uma conta Google vinculada (ADR-029). O `sub` do Google identifica a conta Google; cada
-- uma serve a uma única conta, e cada conta tem no máximo uma.
CREATE TABLE user_google_links (
  subject text PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE REFERENCES users (id),
  linked_at timestamptz NOT NULL DEFAULT now()
);

-- As contas criadas pelo Google guardavam o `sub` em `users`; passam a tê-lo aqui também.
INSERT INTO user_google_links (subject, user_id)
SELECT auth_subject, id FROM users WHERE auth_issuer = 'https://accounts.google.com';

-- Down Migration

DROP TABLE user_google_links;
