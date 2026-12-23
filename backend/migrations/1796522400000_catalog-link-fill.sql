-- Up Migration

-- Preenchimento dos links do YouTube e do Spotify pedido pelo administrador (BR25, ADR-032).
CREATE TABLE catalog_link_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requested_by uuid NOT NULL REFERENCES users (id),
  requested_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  state text NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'completed')),
  filled_youtube integer NOT NULL DEFAULT 0 CHECK (filled_youtube >= 0),
  filled_spotify integer NOT NULL DEFAULT 0 CHECK (filled_spotify >= 0),
  failed integer NOT NULL DEFAULT 0 CHECK (failed >= 0),
  -- O serviço pediu para esperar (cota do dia ou limite de ritmo) até este instante.
  paused_youtube_until timestamptz,
  paused_spotify_until timestamptz,
  completed_at timestamptz,
  CHECK ((state = 'completed') = (completed_at IS NOT NULL))
);

-- No máximo um pedido aberto: um segundo pedido reaproveita o que está em andamento.
CREATE UNIQUE INDEX catalog_link_requests_one_open ON catalog_link_requests ((true))
  WHERE state = 'open';

-- Diário das buscas: a resposta de cada uma, inclusive a vazia, na forma já normalizada
-- (título, canal e endereço públicos). Uma regra nova reavalia daqui, sem gastar cota.
CREATE TABLE catalog_link_searches (
  provider text NOT NULL CHECK (provider IN ('youtube', 'spotify')),
  song_id uuid NOT NULL REFERENCES songs (id) ON DELETE CASCADE,
  candidates jsonb NOT NULL,
  searched_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (provider, song_id)
);

-- Conta as buscas do dia para respeitar a cota.
CREATE INDEX catalog_link_searches_by_day ON catalog_link_searches (provider, searched_at);

-- Down Migration

DROP TABLE catalog_link_searches;
DROP TABLE catalog_link_requests;
