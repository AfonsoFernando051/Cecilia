# Tom e capotraste na playlist

Veja o [passo a passo](../product/GUIA_DE_USO.md#escolha-o-tom-e-o-capotraste) e o [contrato da playlist](../architecture/ARCHITECTURE.md#adr-037--playlists-pessoais-com-modo-músico-e-cópia-offline-dem-053).

## Validação local de 18/12/2026

| Verificação | Resultado |
| --- | --- |
| Web | 911 testes passaram |
| Mobile | 828 testes em 91 suítes passaram |
| Pacotes compartilhados | 2.261 testes passaram |
| Backend de playlists | 23 testes unitários e 18 de integração com PostgreSQL passaram |
| Playwright com API local | Chromium, Firefox e WebKit passaram a 390 px, incluindo axe e recarga |
| Compilação | Next.js em modo real local, backend e exportação Android e iOS com Hermes passaram |
| Análise estática | TypeScript, lint, Prettier e regras de dependências passaram |

O teste no navegador espera a busca terminar antes de abrir a música. A execução mobile em um único processo atingiu o limite de memória do Node. Os quatro lotes abaixo cobrem a suíte inteira.

## Reprodução

Use um PostgreSQL descartável indicado por `TEST_DATABASE_URL`. Instale os navegadores do Playwright no ambiente de testes.

```sh
pnpm --filter @missa/backend test:integration playlists.integration
pnpm --filter @missa/web test:e2e:real capo --browser=all
pnpm --filter @missa/web test --maxWorkers=3
(
  cd apps/mobile
  for n in 1 2 3 4; do
    NODE_OPTIONS=--max-old-space-size=4096 pnpm exec jest --runInBand --forceExit --shard="$n/4" || exit 1
  done
)
```

## Aceite em aparelho

- Salve a mesma música em duas playlists. Em uma escolha A com capotraste na 2ª casa e na outra A sem capotraste. Confira as posições de G e A, respectivamente, inclusive nos diagramas.
- Troque a ordem e reabra cada lista em outro aparelho conectado à mesma conta. Verifique o tom, a casa e a ordem.
- Atualize a cópia baixada, encerre o aplicativo, ative o modo avião e abra de novo pelo menu Downloads. Confira os ajustes e a troca entre músicas.

O aceite em dispositivos físicos e a reabertura em modo avião permanecem pendentes. A migração deve preceder a atualização da API. O ambiente de homologação e a produção não foram alterados nesta validação.
