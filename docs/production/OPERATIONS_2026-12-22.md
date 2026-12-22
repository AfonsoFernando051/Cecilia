# Frente 3 · Operação do Cecília em 22/12/2026

**Manter a homologação.** Os testes locais demonstraram restauração com dados sintéticos e retorno de versão. Não há medição de restauração de snapshot gerenciado, disponibilidade mensal ou entrega externa de alertas. Não houve publicação, migração de banco compartilhado, compra ou criação de infraestrutura remota.

## Revisões e limites

Em 21/12 a develop incorporou o PR #119 em `3ed83e52`. A [CI dessa revisão](https://github.com/AfonsoFernando051/Cecilia/actions/runs/50845371852) foi aprovada. Em 22/12 a develop já estava em `a00f7e3`, com o PR #126 e a migração de extensão melódica. Repetimos a carga nessa revisão. Os builds do exercício de retorno vieram de arquivos Git das duas revisões, com lockfiles próprios. O verificador de restauração usado foi o corrigido nesta frente.

A [CI da segunda revisão](https://github.com/AfonsoFernando051/Cecilia/actions/runs/50904090321) falhou no nível de auditoria moderado. A reprodução local identificou um aviso alto [GHSA-wp8c-jm64-5g84](https://github.com/advisories/GHSA-wp8c-jm64-5g84) no parse5 7.3.0 usado pelo jsdom de testes. A árvore de produção não apresentou o aviso. O override do pnpm reutiliza a versão 8.1.1 já presente, sem desativar verificações. Como há mudança de versão principal transitiva, verificamos o parser do jsdom 26 no Node 22, instalação congelada, tipos e testes. A CI remota da correção ainda precisa rodar.

Com a resolução corrigida passaram 933 testes mobile em 105 suítes, 9 integrações mobile com API e PostgreSQL local, tipos de mobile, web e app-core, verificação de dependências entre módulos e formatação. As duas auditorias do pnpm terminaram sem avisos conhecidos. A suíte de integração encerra o Jest por configuração existente. Os testes locais não substituem os demais jobs da CI.

## Backup e restauração

O teste anterior aceitava uma linha alterada se a quantidade de registros fosse igual. O novo caso mudou um nome fictício depois da restauração. A primeira execução falhou por aceitar a alteração. Agora o [script](../../backend/scripts/verify-restore.sh) usa pg_restore em transação única, compara contagens e calcula SHA-256 sobre o fluxo ordenado das linhas serializadas pelo PostgreSQL. A comparação fixa UTF-8, UTC e ordenação C. O relatório da divergência aponta a tabela, sem reproduzir linhas ou resumos.

Os quatro casos passaram em PostgreSQL 17 local. Foram conferidos destino vazio, recusa de destino com tabelas, perda de linha e alteração com contagem preservada. Use clientes compatíveis com o servidor e Linux com sha256sum. A origem deve estar estável. A ordenação e as leituras integrais podem consumir disco temporário e CPU. Não usar como sonda frequente. A serialização pode variar entre versões ou configurações do PostgreSQL. Isolar divergências para análise. O arquivo do teste é temporário e não substitui cópias diárias.

## Exercício de incidente e retorno

Usamos processos locais vinculados ao loopback, builds Nest e Next, caixa de correio local, banco descartável e chave de sessão exclusiva do ensaio. Nenhum token, registro pessoal ou cifra faz parte das evidências. O primeiro ensaio verificou sessão e espaço pessoal. O segundo acrescentou evento privado, versão sintética publicada, repertório e manifesto com capotraste na casa 2.

| Etapa do segundo ensaio | Resultado e tempo observado |
| --- | --- |
| Parar API antiga, copiar banco estável, restaurar em destino vazio e comparar | 36 tabelas conferidas em 2,50 s |
| Iniciar a API antiga sobre o destino e conferir a jornada | 3,91 s acumulados desde o início da cópia, com a API já parada |
| Aplicar a migração nova com os clientes anteriores | Jornada passou em 0,45 s desde o início desta etapa |
| Subir API nova mantendo a web anterior | Jornada passou em 1,91 s acumulados |
| Subir web nova | Jornada passou em 3,35 s acumulados |
| Reverter web primeiro mantendo API nova | Jornada passou em 1,38 s desde o início do retorno |
| Parar a API local e consultar prontidão | Indisponibilidade detectada durante a troca |
| Iniciar API anterior e conferir recuperação | Jornada passou em 2,82 s acumulados desde o início do retorno |

Em cada etapa disponível consultamos a página de exclusão, as três sondas, a sessão original, o espaço pessoal, o repertório publicado e o manifesto pela web. Conferimos a versão e o capotraste. A migração aditiva permaneceu aplicada. Não houve downgrade do banco nem teste de criação de uma nova melodia pelo cliente anterior. Os tempos são amostras locais. Não houve gravação concorrente nem perda observada no conjunto sintético. Isso não determina o RPO real do provedor. A meta de recuperação de 8 h considera também detecção, decisão, restauração e reconciliação. A meta de perda é de até 24 h.

Para repetir, preparar duas cópias limpas das revisões com `git archive`, instalar com `pnpm install --frozen-lockfile` e compilar backend e web em cada uma. Configurar a web em modo real, proxy para 127.0.0.1 na porta 3281, afinador ligado e porta web 3280. Usar credenciais efêmeras iguais durante as trocas, SMTP desligado e sem chaves de push reais. Migrar primeiro a base antiga. Criar conta sintética e publicar um item de teste como no [preparo da carga](../../tooling/performance/scenarios.ts), restrito ao banco descartável. Parar as gravações. Seguir o [roteiro da cópia](BACKUP_RECOVERY.md) e a ordem acima. Se qualquer conferência falhar, interromper a promoção e preservar o destino isolado até o diagnóstico. Nunca executar esse preparo em banco compartilhado.

## Alertas e diagnóstico

Em 22/12 a amostra da homologação era API v42 e web v41. A página `/delete-account` respondeu 200 em 172 ms. Na API, sob `/api/v1`, saúde respondeu 200 em 108 ms, prontidão em 99 ms e operação em 86 ms. As rotas públicas `/metrics` e `/api/v1/metrics` retornaram 404. Na porta privada 9091 os indicadores de erros HTTP, lentidão, purga atrasada e ausência de coleta estavam em zero.

As oito consultas do [painel](../../tooling/observability/cecilia-grafana.json) foram aceitas pelo Prometheus da Fly filtrando a API de homologação. Retornaram respectivamente 2, 1, 0, 0, 4, 4, 4 e 1 séries. A ausência de séries de erros e cancelamentos não é medição de zero. Não foi confirmada a instalação visual do painel.

Os 24 testes de observabilidade, telemetria, alertas e agendamento passaram com PostgreSQL local. Cobrem ativação e recuperação, indisponibilidade de banco, operação degradada com prontidão preservada, correlação do código de suporte com um único registro e ausência de dados sensíveis nos cenários exercitados. Os três testes do planejador de release e os três da ferramenta de carga também passaram.

## Carga da API local

Três execuções independentes por revisão. Em cada patamar há três ondas, com 20 itens no repertório. Cada célula traz os três p95 em ms na ordem dos arquivos de `a00f7e3`. Cada execução descarta cinco aquecimentos por cenário.

| Concorrência | Catálogo | Repertório | Manifesto offline |
| ---: | --- | --- | --- |
| 10 | 49 / 69 / 47 | 26 / 30 / 31 | 30 / 28 / 23 |
| 50 | 166 / 168 / 147 | 117 / 101 / 110 | 122 / 116 / 117 |
| 100 | 233 / 237 / 240 | 232 / 213 / 252 | 226 / 245 / 209 |
| 250 | 573 / 594 / 627 | 531 / 480 / 466 | 577 / 526 / 521 |
| 500 | 1.001 / 1.001 / 1.004 | 1.029 / 938 / 921 | 1.220 / 1.139 / 1.041 |

Foram 24.570 leituras medidas por revisão, 49.140 no conjunto e zero erros HTTP ou respostas vazias nos ensaios. Com 100 participantes, o maior p95 foi 249 ms em [3ed83e52](../../tooling/performance/reports/operacao-3ed83e52/) e 252 ms em [a00f7e3](../../tooling/performance/reports/operacao-a00f7e3/), dentro do RNF03 de 500 ms. A partir de 250 há violações desse tempo de referência. Medir fila do pool, CPU e consultas antes de planejar expansão. Não extrapolar para capacidade hospedada, tempo de abertura no telefone ou disponibilidade mensal.

## Comandos de conferência

Executar na raiz, com TEST_DATABASE_URL apontando exclusivamente para PostgreSQL descartável. Para carga, usar o [roteiro local](../../tooling/performance/README.md) com a porta 55489 livre. O script cria seu próprio banco. Não rodar builds durante a medição.

```sh
pnpm install --frozen-lockfile
pnpm audit --audit-level moderate
pnpm audit --prod --audit-level moderate
pnpm format:check
pnpm deps:check
for package in mobile web app-core; do
  pnpm --filter "@missa/$package" typecheck || exit 1
done
pnpm --filter @missa/mobile test --maxWorkers=2 --workerIdleMemoryLimit=768MB
pnpm test:integration:mobile
pnpm --filter @missa/backend test:restore
pnpm --filter @missa/backend test:integration observability alerts telemetry account-purge-schedule --maxWorkers=2
node --test docs/production/automation/plan.test.mjs
(cd backend && node --import tsx --test ../tooling/performance/load.test.ts)
pnpm exec tsc -p tooling/performance
backend/node_modules/.bin/eslint -c backend/eslint.config.js tooling/performance/*.ts
out=$(mktemp -d)
for n in 1 2 3; do
  bash tooling/performance/run.sh > "$out/run-$n.json" || exit 1
done
```

## Pendências externas

- Confirmar a retenção do provedor e restaurar uma cópia autorizada em ambiente segregado. Medir idade dos dados e tempo total, incluindo conciliação de acessos e exclusões.
- Confirmar o painel salvo, monitores externos e destinatário autorizado. Ensaiar os dois avisos de indisponibilidade e recuperação sem derrubar a aplicação compartilhada. Nenhum e-mail foi enviado.
- Confirmar CI do candidato, inventário das imagens imutáveis, autorização da release e responsável pelo incidente. Seguir o [processo de publicação](RELEASE_PROCESS.md) e o [plano de recuperação](DISASTER_RECOVERY.md). O ensaio local não autoriza promoção.
