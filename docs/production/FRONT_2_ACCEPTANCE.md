# Frente 2 · ensaio integrado de 16/12/2026

**Decisão inicial — aguardar integração.** A atualização por fast-forward levou a `develop` de `a22ae46` a `03804fa` (PR #86). A consulta ao GitHub e ao histórico local não encontrou as quatro entregas de Claude nessa revisão. Os resultados deste ensaio são de uma composição local e não certificam a `develop` nem uma versão pública.

## Origem e isolamento

| Frente | Branch local | Último commit no recorte | Material local adicional |
|---|---|---|---|
| Planos | feat/entitlements-integration | 544ddcd | Telas e testes web/mobile e contratos em edição |
| Preferências | feat/web-notification-preferences | 9ee1baf | Perfil, documentação e teste real de persistência |
| Recorrências | test/recurring-events-acceptance | 119712b | Adaptador simulado e teste |
| Web Push | feat/web-push | dd82ec2 | Testes de integração, serviço local e fixtures |

Foram combinados em worktree separado os diffs de cada diretório a partir do ancestral comum e os testes novos relevantes. O roteiro auxiliar de capturas `zz-prefs-shots.spec.ts` ficou de fora. Os quatro diretórios de origem permaneceram intactos. Não houve merge na develop ou envio do trabalho em curso para o GitHub.

- A junção dos simuladores web produziu conflito em `apps/web/src/test/fake-api.ts`. Preservar as duas rotas GET, `/me/entitlements` e `/me/notification-preferences`.
- O lint encontrou `userId` não usado no caso de lembrete recorrente em `backend/test/web-push.integration.test.ts`. Foi removido da desestruturação apenas no ensaio. Os 34 casos do arquivo e o lint do backend passaram depois.
- A composição inicial tinha 103 arquivos diferentes da base. Árvore Git local inicial `3387f746ed385aa43f16207cf9481434458984bd`, após o ajuste de lint `b9c2fb8833430b8a0bf740750865380c2fb560ec`. São identificadores locais de árvores, sem commit publicado. Os quatro SHAs sozinhos não reproduzem mudanças sem commit.

## Revisão das entregas

### Web Push e preferências

A migração acrescenta uma inscrição de navegador por sessão com endpoint único e chaves de cifragem. A reversão dessa migração apaga inscrições web. Confirmar reinscrição antes de planejar rollback. O remetente valida os serviços permitidos, não segue redirecionamentos e usa VAPID. Os testes usam serviço local, com assinatura e conteúdo cifrado verificados. Cobrem envio concorrente sem duplicidade, troca de sessão, remoção de acesso, preferências desativadas, evento cancelado, ocorrência recorrente e assinatura expirada. A marca de entrega é gravada antes do envio. Ela não prova que uma pessoa recebeu o aviso.

O perfil grava alterações de conta em sequência. O cenário real testa os padrões iniciais, mudança de antecedência, desativação, falha de gravação e releitura em outra sessão. Ativação de um dispositivo é uma operação distinta.

**Bloqueio funcional do recorte.** Não foram encontrados na web o registro com PushManager nem os manipuladores de push e clique do service worker. Antes do aceite, validar permissão, inscrição, revogação, toque no aviso, troca de conta, atualização e reinício offline com o mesmo worker. Não houve envio externo por FCM, APNs ou serviço de navegador.

### Planos e permissões

O endpoint de conta requer autenticação, responde com cache desativado e usa o plano fornecido pelo servidor. A fonte atual sempre retorna gratuito e libera os oito direitos (seis desde 20/12/2026: saíram os dois sem recurso definido). Os testes incluem sessão ausente, token inválido e perfis distintos. O plano não substitui a autorização por ministério. Não foi implementada cobrança nem validado um plano pago. A ADR-046 está proposta na branch de origem.

### Recorrências e séries

O domínio cobre mês sem dia 31, ano bissexto, intervalos longos e mudança de horário. O PostgreSQL foi exercitado com alteração de data única, datas seguintes, encerramento, concorrência e negativas de acesso entre ministérios. Conferir especialmente a distinção entre ocorrência com repertório independente e evento com várias datas que compartilham um repertório. A notificação do mesmo instante não deve sair duas vezes.

## Homologação gratuita

A API compilada e o Next standalone foram iniciados em loopback, com PostgreSQL temporário recém-migrado, chave efêmera, caixa de e-mail local e sem credenciais de push externas. Endereço da sessão [web local](http://127.0.0.1:3280), API em 127.0.0.1 na porta 3281. A disponibilidade dura enquanto os processos locais estiverem ativos. Usar somente contas e dados de teste.

O endpoint de prontidão respondeu HTTP 200. Em Chromium, uma conta sintética passou pelo cadastro. Sem sessão, a API de planos respondeu 401. Com sessão, retornou gratuito, oito direitos e no-store. A tela mostrou acesso offline e ocultou Premium. Simular 503 na consulta de plano exibiu o aviso de indisponibilidade sem bloquear o perfil. A escolha de desligar o aviso de início foi confirmada no servidor após recarregar a tela.

A [homologação remota](../development/DEPLOY.md) usa infraestrutura tarifada e não recebeu esta composição incompleta. Não foram contratados serviços nem enviados dados de teste a terceiros. Repetir os testes na revisão integrada e confirmar uma modalidade de publicação sem custo antes de promover.

## Resultados de regressão

| Conjunto | Casos aprovados | Observação |
|---|---:|---|
| Pacotes compartilhados | 2.595 | 292 de tokens, 542 de domínio, 466 do cliente HTTP e mock, 16 de idioma, 55 de sincronização, 551 de cifras e 673 de app-core |
| API | 1.231 | 120 arquivos com PostgreSQL local, inclusive recorrências, direitos, autorização e Web Push |
| Web | 921 | 97 arquivos Vitest |
| Mobile | 824 | 89 arquivos Jest |
| Mobile com API | 8 | 5 arquivos, ambiente Android simulado e PostgreSQL real |
| Configuração de publicação | 12 | Valores sintéticos |

Total de 5.591 testes acima sem contar repetições, Playwright ou os três ensaios de restauração, que também passaram. Os builds da API e web, a exportação Expo Android/iOS, tipos, formatação, limites de dependência e lint após o ajuste passaram. Exportar bundles não valida assinaturas de loja ou execução em aparelhos físicos.

O Jest em processo único atingiu o limite do heap. A lista produzida por `jest --listTests --runInBand` foi dividida em grupos de até 12 arquivos, com limite de heap de 3.072 MiB. O primeiro lote terminou os 274 testes com sucesso, mas manteve recursos abertos. O processo foi encerrado depois do resumo e os sete lotes seguintes usaram `--forceExit` após as asserções. Houve avisos de act do React. Investigar encerramento com `--detectOpenHandles` e sincronização dos testes antes de tomar esse resultado como evidência de estabilidade da CI.

### Navegadores

A primeira execução real em Chromium falhou ao exigir o menu antigo sem Planos. O teste de ministério ajustado manteve a lista exata e passou nas larguras 390 e 1.440. Em demonstração os cinco cenários de telas excederam 30 s em paralelo e passaram com um worker dentro do tempo original.

No Firefox, a escolha de tema passou na repetição. A moderação falhou duas vezes nas duas larguras, na abertura da música para denúncia. A busca podia exibir o link da descoberta antes da lista filtrada. Exigir a URL de busca, o total de uma música e o link dentro da lista fez os dois testes passarem. Na paginação a segunda página já estava indicada enquanto a lista anterior ainda estava visível. O teste passou a aguardar o total, que só aparece com dados atuais, antes de ler o título. Avaliar também se convém sinalizar melhor essa transição na interface.

O WebKit inicialmente não abriu por falta de bibliotecas da estação. Os pacotes do arquivo assinado do Ubuntu foram extraídos em diretório temporário, sem sudo. Uma cópia do lançador usou libicu74 e libgstcodecparsers da libgstreamer-plugins-bad1.0-0. A execução completa com esse ambiente passou em 24 casos reais e 81 de demonstração. As preferências de notificação passaram nos três navegadores, inclusive a falha de gravação. WebKit local não equivale ao Safari instalado no iPhone.

Os ajustes de navegação, busca e paginação ficaram restritos à cópia de ensaio. A expectativa de Planos depende da integração dessa funcionalidade. A árvore final do ensaio foi `681de924cacad070de9c4c5c26346eceed092bda`. Os ajustes posteriores ao build alteram apenas testes.

### Como repetir após a integração

Registrar o SHA integrado, obter o lockfile congelado e preparar TEST_DATABASE_URL para um PostgreSQL de testes vazio. Executar as jornadas de cada navegador com schema novo, em sequência, sem outros builds. Manter o microfone simulado nos testes compatíveis.

~~~sh
pnpm install --offline --frozen-lockfile
pnpm format:check
pnpm deps:check
pnpm -r --workspace-concurrency=2 run typecheck
pnpm -r --workspace-concurrency=2 run lint
node --test tooling/release/check.test.mjs
pnpm --filter './packages/*' --workspace-concurrency=2 run test
pnpm --filter @missa/backend test:integration --maxWorkers=2
pnpm --filter @missa/backend test:restore
pnpm --filter @missa/mobile test:integration --runInBand
pnpm --filter @missa/mobile test --maxWorkers=2
pnpm --filter @missa/web test --maxWorkers=2
pnpm --filter @missa/backend build
pnpm --filter @missa/web build
for browser in chromium firefox webkit; do
  pnpm --filter @missa/web test:e2e --browser="$browser" --workers=1
  pnpm --filter @missa/web test:e2e:real --browser="$browser" --workers=1
done
~~~

Para compilar o candidato web local, use `NEXT_DIST_DIR=.next-e2e NEXT_PUBLIC_API_MODE=real NEXT_OUTPUT=standalone API_PROXY_TARGET=http://127.0.0.1:3281 pnpm --filter @missa/web build`. Copie os recursos estáticos e públicos seguindo o Dockerfile, respeitando o diretório de saída escolhido. Para o Expo, habilite modo real e downloads com a URL de homologação e execute `EXPO_OFFLINE=1 pnpm --filter @missa/mobile build --max-workers 2`. A exportação não efetua login nem envia requisições de carga para esse endereço.

## Consolidação dos cenários Playwright

| Navegador | Demonstração | API real local | Omitidos pela configuração original |
|---|---:|---:|---:|
| Chromium | 87 | 25 | 0 |
| Firefox | 81 | 25 | 6 |
| WebKit | 81 | 24 | 7 |

Foram 323 cenários com resultado positivo após as repetições e os ajustes. Os 13 casos omitidos pela própria matriz exigem emulação ou microfone simulado específico do navegador. A contagem considera cada par de cenário e navegador uma vez. Não houve uma única execução verde de ponta a ponta. Na última repetição do Firefox passaram as quatro combinações de biblioteca e as duas de moderação. A jornada de ministério em Chromium foi revalidada no servidor local standalone. Não dispensar a CI da revisão integrada.

## Carga da composição local

Três rodadas do [roteiro existente](../../tooling/performance/README.md), sem os demais testes em paralelo. Cada rodada usou banco descartável, um evento com 20 itens e 500 contas sintéticas. O p95 em milissegundos inclui o consumo do corpo pelo gerador no mesmo processo da API. Cada célula segue a ordem das três execuções.

| Concorrência | Biblioteca | Repertório | Download |
|---:|---:|---:|---:|
| 10 | 63 / 50 / 45 | 27 / 33 / 35 | 26 / 27 / 29 |
| 50 | 178 / 149 / 169 | 117 / 110 / 118 | 108 / 110 / 109 |
| 100 | 230 / 211 / 218 | 270 / 237 / 216 | 217 / 215 / 229 |
| 250 | 542 / 583 / 548 | 611 / 472 / 468 | 545 / 519 / 502 |
| 500 | 956 / 952 / 971 | 927 / 897 / 882 | 1065 / 1034 / 1001 |

As 24.570 leituras medidas tiveram zero erros pelo critério HTTP da suíte. Os 45 aquecimentos não entram nos totais. Com 100 usuários as medianas dos p95 foram 218, 237 e 217 ms. As três operações ficaram abaixo dos 500 ms em todas as rodadas nesse patamar. A mediana anterior do repertório era 228 ms. A diferença de 9 ms não basta para concluir regressão. O ensaio não mede entrega de push, velocidade em aparelho ou capacidade de infraestrutura remota.

Relatórios com p50, p95, p99 e erros por cenário — [rodada 1](../../tooling/performance/reports/frente2-03804fa/run-1.json), [rodada 2](../../tooling/performance/reports/frente2-03804fa/run-2.json), [rodada 3](../../tooling/performance/reports/frente2-03804fa/run-3.json).

## Condições para promover

1. Integrar as quatro entregas em uma revisão rastreável, resolver a colisão dos simuladores e confirmar a decisão sobre planos.
2. Completar e homologar a parte do Web Push no navegador. Testar troca de conta e revogação após entrega em aparelho real.
3. Revisar os ajustes de testes descritos acima, investigar os recursos abertos do Jest e executar a CI e a carga novamente no SHA final.
4. Confirmar o ambiente remoto e os custos antes de publicar. Repetir os [aceites físicos](ACCEPTANCE_TESTS.md) nas plataformas previstas.
