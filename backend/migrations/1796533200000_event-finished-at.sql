-- Up Migration

-- Evento de um dia não tem mais duração fixa: fica em andamento até a equipe finalizar (BR18).
ALTER TABLE events ADD COLUMN finished_at timestamptz;

-- Os que já passariam pela regra antiga (duas horas depois do início) entram como finalizados,
-- para não aparecerem em andamento de uma vez.
UPDATE events
SET finished_at = starts_at + interval '2 hours'
WHERE end_date IS NULL AND status = 'scheduled' AND starts_at + interval '2 hours' <= now();

-- Down Migration

ALTER TABLE events DROP COLUMN finished_at;
