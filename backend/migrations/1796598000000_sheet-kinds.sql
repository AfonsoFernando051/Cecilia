-- Up Migration

-- Uma música pode ter mais de uma cifra: a completa, a simplificada e o riff (BR58, ADR-051). O
-- que já existe é a completa. A revisão segue uma só por música, e os repertórios publicados
-- continuam apontando para a mesma versão (BR06).
ALTER TABLE song_versions
  ADD COLUMN kind text NOT NULL DEFAULT 'complete'
    CONSTRAINT song_versions_kind_check CHECK (kind IN ('complete', 'simplified', 'riff'));

-- Down Migration

-- Sem o tipo, a simplificada publicada depois passaria por completa: sai de uso antes.
UPDATE song_versions SET status = 'rejected', rejection_reason = 'Tipo de cifra desfeito'
WHERE kind <> 'complete' AND status <> 'rejected';

ALTER TABLE song_versions DROP COLUMN kind;
