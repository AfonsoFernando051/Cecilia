-- Up Migration

-- Eventos recorrentes (BR42, ADR-043): a regra fica aqui, e cada ocorrência é um evento comum, com
-- repertório próprio, gerado até 90 dias à frente.
CREATE TABLE event_recurrences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ministry_id uuid NOT NULL REFERENCES ministries (id),
  -- O retiro tem vários dias e a novena já é um evento de nove datas: não se repetem.
  type text NOT NULL CHECK (type IN ('mass', 'rehearsal', 'praise-adoration', 'fellowship')),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  timezone text NOT NULL CHECK (char_length(timezone) BETWEEN 1 AND 64),
  location text NOT NULL CHECK (char_length(trim(location)) BETWEEN 1 AND 200),
  location_id uuid NOT NULL REFERENCES locations (id),
  -- Horário local no fuso da regra; cada ocorrência o converte na própria data.
  start_time time NOT NULL,
  starts_on date NOT NULL,
  frequency text NOT NULL
    CHECK (frequency IN ('daily', 'weekly', 'monthly-day', 'monthly-weekday', 'yearly')),
  repeat_interval smallint NOT NULL CHECK (repeat_interval BETWEEN 1 AND 99),
  -- 0 é domingo e 6 é sábado.
  weekdays smallint[] CHECK (
    cardinality(weekdays) BETWEEN 1 AND 7 AND weekdays <@ ARRAY[0, 1, 2, 3, 4, 5, 6]::smallint[]
  ),
  month_day smallint CHECK (month_day BETWEEN 1 AND 31),
  -- -1 é a última semana do mês.
  month_week smallint CHECK (month_week IN (1, 2, 3, 4, -1)),
  weekday smallint CHECK (weekday BETWEEN 0 AND 6),
  -- Sem os dois, a repetição não termina. Encerrada, termina na véspera da mudança.
  until_date date,
  occurrence_count smallint CHECK (occurrence_count BETWEEN 1 AND 500),
  -- Até onde as ocorrências já existem, e se não há mais nenhuma por vir.
  generated_until date,
  complete boolean NOT NULL DEFAULT false,
  -- Quando alguém a encerrou ou a trocou por outra (BR43).
  ended_at timestamptz,
  created_by uuid NOT NULL REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Avança a cada mudança; é o ETag usado em If-Match.
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  -- Cada campo do padrão só com a frequência que o usa.
  CONSTRAINT event_recurrences_pattern_check CHECK (
    (frequency = 'weekly') = (weekdays IS NOT NULL)
    AND (frequency = 'monthly-day') = (month_day IS NOT NULL)
    AND (frequency = 'monthly-weekday') = (month_week IS NOT NULL)
    AND (month_week IS NULL) = (weekday IS NULL)
  ),
  CONSTRAINT event_recurrences_end_check CHECK (until_date IS NULL OR occurrence_count IS NULL),
  -- A ocorrência fica no ministério e no tipo da regra.
  CONSTRAINT event_recurrences_key UNIQUE (id, ministry_id, type)
);

CREATE INDEX event_recurrences_active ON event_recurrences (ministry_id)
  WHERE ended_at IS NULL AND NOT complete;

ALTER TABLE events ADD COLUMN recurrence_id uuid;
-- A data local que a regra deu; não muda quando a ocorrência é remarcada.
ALTER TABLE events ADD COLUMN recurrence_date date;
-- Editada em "Só esta data": deixa de receber as mudanças da regra.
ALTER TABLE events ADD COLUMN recurrence_detached boolean NOT NULL DEFAULT false;
ALTER TABLE events ADD CONSTRAINT events_recurrence_fkey
  FOREIGN KEY (recurrence_id, ministry_id, type)
  REFERENCES event_recurrences (id, ministry_id, type);
ALTER TABLE events ADD CONSTRAINT events_recurrence_date_check
  CHECK ((recurrence_id IS NULL) = (recurrence_date IS NULL));
ALTER TABLE events ADD CONSTRAINT events_recurrence_detached_check
  CHECK (recurrence_id IS NOT NULL OR NOT recurrence_detached);
-- Cada ocorrência tem o próprio repertório: não divide datas com outras (BR39).
ALTER TABLE events ADD CONSTRAINT events_recurrence_single_date_check
  CHECK (recurrence_id IS NULL OR series_id IS NULL);
-- A data cancelada ou remarcada não é gerada de novo.
ALTER TABLE events ADD CONSTRAINT events_recurrence_date_key UNIQUE (recurrence_id, recurrence_date);

-- Down Migration

-- As ocorrências continuam como eventos avulsos, com o repertório que tiverem.
ALTER TABLE events DROP CONSTRAINT events_recurrence_date_key;
ALTER TABLE events DROP CONSTRAINT events_recurrence_single_date_check;
ALTER TABLE events DROP CONSTRAINT events_recurrence_detached_check;
ALTER TABLE events DROP CONSTRAINT events_recurrence_date_check;
ALTER TABLE events DROP CONSTRAINT events_recurrence_fkey;
ALTER TABLE events DROP COLUMN recurrence_detached;
ALTER TABLE events DROP COLUMN recurrence_date;
ALTER TABLE events DROP COLUMN recurrence_id;
DROP TABLE event_recurrences;
