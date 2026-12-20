-- Up Migration

-- O convite vira um link de grupo: serve para várias pessoas, sem prazo, até ser revogado (BR13).
-- Os convites já criados mantêm o prazo que prometeram.
ALTER TABLE invitations ALTER COLUMN expires_at DROP NOT NULL;

-- Quem foi removido não volta com um link que já tinha, só com um criado depois da saída.
ALTER TABLE ministry_members ADD COLUMN left_at timestamptz;

-- Down Migration

ALTER TABLE ministry_members DROP COLUMN left_at;
-- A versão anterior exige um prazo e aceita cada convite uma vez: os links sem prazo se encerram.
UPDATE invitations SET status = 'revoked' WHERE expires_at IS NULL AND status = 'pending';
UPDATE invitations SET expires_at = created_at + interval '7 days' WHERE expires_at IS NULL;
ALTER TABLE invitations ALTER COLUMN expires_at SET NOT NULL;
