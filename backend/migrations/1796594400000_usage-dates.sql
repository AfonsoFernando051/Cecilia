-- Up Migration

-- As datas que o relatório de uso conta (BR57, ADR-050). Sem valor padrão ao criar a coluna, para
-- as linhas que já existem não ganharem a data de hoje.
ALTER TABLE users ADD COLUMN created_at timestamptz;
-- Toda conta nasce com uma sessão, e as sessões não são apagadas: a primeira diz quando foi.
UPDATE users SET created_at = first_session.at
FROM (SELECT user_id, min(created_at) AS at FROM auth_sessions GROUP BY user_id) first_session
WHERE first_session.user_id = users.id;
ALTER TABLE users ALTER COLUMN created_at SET DEFAULT now();

-- Quem já participava fica sem data: ela não foi registrada.
ALTER TABLE ministry_members ADD COLUMN joined_at timestamptz;
ALTER TABLE ministry_members ALTER COLUMN joined_at SET DEFAULT now();

-- Down Migration

ALTER TABLE ministry_members DROP COLUMN joined_at;
ALTER TABLE users DROP COLUMN created_at;
