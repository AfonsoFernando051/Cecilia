# Tom e capotraste em playlists e repertórios de eventos

## Repertórios de eventos

Na web e no mobile, quem edita o repertório escolhe o tom e a casa por ocorrência. Salvar altera o rascunho. Publicar cria uma revisão com esses valores. A leitura compartilhada, o modo músico e os pacotes de download usam a revisão publicada. Uma preferência pessoal muda apenas a leitura individual. As exportações com acordes usam as posições para o capotraste indicado.

O campo `eventKey` mantém o tom que deve soar. O campo `capo` aceita inteiros de 0 a 12. Zero ou ausência no envio do rascunho significa sem capotraste. Um cliente antigo pode apagar o ajuste ao salvar. Atualize os editores antes de usar a opção. Aplique `1796576400000_setlist-capo.sql` antes da API e depois atualize os clientes. As linhas existentes recebem zero. Para reverter, volte os clientes e a API primeiro. Faça backup antes do Down, que apaga as casas gravadas nas duas tabelas.

### Como conferir

1. Adicione a mesma música duas vezes. Use D nas duas, com casa 2 na primeira e sem capotraste na segunda. Salve, reabra e confira os dois itens.
2. Publique. Em outra conta sem ajuste pessoal, confira posições de C e D respectivamente. Verifique o link compartilhado e a exportação com acordes.
3. Remova o capotraste e salve. Confira que o link mantém a versão anterior até a nova publicação.
4. Atualize o download, encerre o app, ative o modo avião e reabra o repertório. Esse teste físico segue pendente.

### Validação local dos eventos

As suítes relacionadas passaram com 149 testes web, 122 mobile, 24 de domínio, 42 do cliente HTTP, 41 do app-core, 72 unitários do backend e 105 de integração com PostgreSQL. O Playwright passou nos seis cenários de catálogo com API local (Chromium, Firefox e WebKit a 390 e 1440 px). TypeScript, lint, dependências, formatação dos arquivos TypeScript e build do backend passaram. A exportação Expo de Android e iOS passou sem bytecode.

Para repetir, use um banco descartável em `TEST_DATABASE_URL` e execute as integrações e o Playwright em sequência.

```sh
pnpm --filter @missa/domain test setlist
pnpm --filter @missa/api-client test setlist offline sharing
pnpm --filter @missa/app-core test setlist --maxWorkers=3
pnpm --filter @missa/backend test setlist offline
pnpm --filter @missa/backend test:integration setlist offline
pnpm --filter @missa/web test setlist musician offline --maxWorkers=2
pnpm --filter @missa/web test:e2e:real catalog.spec --browser=all
(cd apps/mobile && NODE_OPTIONS=--max-old-space-size=4096 pnpm exec jest --runInBand --forceExit 'setlist|musician|offline')
```

## Playlists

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
