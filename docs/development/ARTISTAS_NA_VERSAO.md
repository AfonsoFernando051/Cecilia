# Alteração de artistas em Propor nova versão

Na web e no mobile, o editor inicia com os artistas atuais na ordem do crédito. Para músicas antigas sem vínculos, usa o texto do crédito como primeiro campo. O título permanece fixo. A permissão de propor continua restrita a quem enviou ou à moderação, com uma proposta pendente por música.

## API e persistência

O corpo de `POST /songs/:songId/versions` aceita `artists` opcional com 1 a 5 nomes. Os editores removem campos vazios. A API valida os nomes, elimina repetições por nome normalizado e limita o crédito unido por “ / ” a 200 caracteres. Uma lista ausente ou idêntica à atual mantém o crédito. A ordem importa.

Quando há alteração, `song_versions.proposed_artists` guarda os nomes e a resposta inclui `proposedArtists`. Nenhum artista novo entra na busca antes da aprovação. A aprovação usa a transação da revisão e o registro de auditoria da versão, reaproveita ou cria artistas, substitui os vínculos ordenados e atualiza o crédito e a busca. A recusa mantém a música como estava. A troca do crédito de uma música não renomeia a ficha global do artista.

Aplique [a migração](../../backend/migrations/1796580000000_version-artists.sql) antes de atualizar a API e depois os aplicativos. Versões anteriores mantêm a coluna nula. Antes de reverter, resolva as propostas pendentes e faça backup. O Down apaga o histórico desse campo e preserva os vínculos já aprovados.

## Validação local

Passaram 58 testes web, 48 mobile, 55 de app-core, 96 do cliente, 161 unitários do backend e 105 de integração. Para repetir, configure `TEST_DATABASE_URL` com PostgreSQL descartável.

```sh
pnpm --filter @missa/web test chord-editor moderation --maxWorkers=2
(cd apps/mobile && pnpm exec jest --runInBand --forceExit 'chord-editor|moderation')
pnpm --filter @missa/app-core test submission moderation --maxWorkers=2
pnpm --filter @missa/api-client test song moderation
pnpm --filter @missa/backend test catalog moderation
pnpm --filter @missa/backend test:integration song artist moderation
```

Para o aceite manual, abra uma música publicada por você. Corrija o primeiro nome e acrescente um segundo. Envie e confira o crédito anterior na Biblioteca. Na moderação, confira a ordem em **Artistas propostos**. Recuse e verifique que nada mudou. Repita com aprovação e procure a música pelo segundo nome. Depois proponha remover o segundo artista e confira a atualização após aprovar.
