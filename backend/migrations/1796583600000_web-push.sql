-- Up Migration

-- O navegador recebe os avisos por Web Push (ADR-044, BR45). A inscrição dele não tem token: tem
-- o endereço do serviço de push do navegador e as duas chaves que cifram o aviso (RFC 8291). O
-- endereço e as chaves nunca vão para logs ou métricas.
ALTER TABLE push_subscriptions
  DROP CONSTRAINT push_subscriptions_platform_check,
  ADD CONSTRAINT push_subscriptions_platform_check
    CHECK (platform IN ('android', 'ios', 'web')),
  ALTER COLUMN token DROP NOT NULL,
  -- O serviço de push recusou o endereço ou o token: a inscrição espera a renovação do aparelho.
  ADD COLUMN expired_at timestamptz,
  ADD COLUMN endpoint text CHECK (char_length(endpoint) BETWEEN 1 AND 2048),
  -- Base64url sem preenchimento: o ponto P-256 não comprimido (65 octetos) e o segredo (16).
  ADD COLUMN p256dh text CHECK (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  ADD COLUMN auth text CHECK (auth ~ '^[A-Za-z0-9_-]{22}$'),
  -- O app tem token; o navegador, endereço e chaves. Nunca os dois.
  ADD CONSTRAINT push_subscriptions_address_check CHECK (
    CASE platform
      WHEN 'web' THEN token IS NULL AND endpoint IS NOT NULL AND p256dh IS NOT NULL
                      AND auth IS NOT NULL
      ELSE token IS NOT NULL AND endpoint IS NULL AND p256dh IS NULL AND auth IS NULL
    END
  ),
  -- O mesmo navegador em duas sessões receberia o aviso duas vezes, como o token do app.
  ADD CONSTRAINT push_subscriptions_endpoint_key UNIQUE (endpoint);

-- Down Migration

DELETE FROM push_subscriptions WHERE platform = 'web' OR expired_at IS NOT NULL;

ALTER TABLE push_subscriptions
  DROP CONSTRAINT push_subscriptions_endpoint_key,
  DROP CONSTRAINT push_subscriptions_address_check,
  DROP COLUMN auth,
  DROP COLUMN p256dh,
  DROP COLUMN endpoint,
  DROP COLUMN expired_at,
  ALTER COLUMN token SET NOT NULL,
  DROP CONSTRAINT push_subscriptions_platform_check,
  ADD CONSTRAINT push_subscriptions_platform_check CHECK (platform IN ('android', 'ios'));
