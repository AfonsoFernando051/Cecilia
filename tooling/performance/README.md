# Ensaio local da API do Cecília

Esta suíte usa o Node, o PostgreSQL e as dependências já adotadas no repositório. Não precisa de k6, conta externa, credencial de usuário ou serviço pago. O processo que gera as requisições também hospeda a API NestJS de teste. Não há parâmetro de endereço da API.

## Reproduzir

Use Linux, Node 22.12 ou superior, pnpm do projeto, OpenSSL e binários completos do PostgreSQL incluindo pg_config, initdb, pg_ctl e createdb. Rode como usuário comum, com a porta local 55489 livre. Separe cerca de dois minutos por execução e evite outros builds simultâneos.

~~~sh
pnpm install --frozen-lockfile
(cd backend && node --import tsx --test ../tooling/performance/load.test.ts)
pnpm exec tsc -p tooling/performance
backend/node_modules/.bin/eslint -c backend/eslint.config.js tooling/performance/*.ts
bash tooling/performance/run.sh > /tmp/cecilia-medicao.json
node tooling/release/load-report.mjs /tmp/cecilia-medicao.json
~~~

O lançador cria um diretório temporário e um PostgreSQL novo protegido por senha aleatória, em loopback. Define a conexão de teste somente no subprocesso. Usa o [harness do backend](../../backend/test/harness.ts) para aplicar as migrações em schema isolado e servir em porta dinâmica local. Não carregue arquivos .env. Se a porta já estiver ocupada, interrompa o ensaio e aguarde o outro processo. O encerramento normal para o cluster e apaga apenas o diretório gerado. Não use rastreamento de shell com `set -x`.

## Interpretação

A preparação cria 500 sessões distintas, um grupo fictício, 20 músicas sintéticas e um repertório publicado. Uma conta auxiliar faz a preparação. Cada um dos três cenários começa com cinco leituras de aquecimento. Em seguida há três ondas por patamar de 10, 50, 100, 250 e 500 pessoas. Cada participante faz um GET por onda. A próxima onda aguarda a anterior. O relatório contém 15 linhas, 8.190 leituras medidas e nenhuma identidade. Os 15 aquecimentos e a preparação ficam fora das estatísticas.

O tempo é medido em milissegundos até consumir o corpo inteiro. Sucesso exige HTTP 200 e resposta não vazia. Erro, redirecionamento ou limite de 15 segundos interrompem a sequência ao terminar o patamar. Um arquivo vazio com saída de erro não é resultado válido. Os percentis usam posto mais próximo, sem interpolação. O ensaio mede rajadas de chegadas simultâneas, não concorrência sustentada nem pessoas por minuto. Não extrapole capacidade comercial a partir dele.

[Resultados e limitações](../../docs/production/PERFORMANCE.md)

O verificador aceita vários arquivos e falha se qualquer um tiver cenários ausentes ou repetidos, contagem incorreta, erros, percentis inválidos ou p95 acima de 500 ms com 100 usuários no catálogo ou repertório. Consulte os [nove ensaios da frente 9](../../docs/production/MONITORING_RECOVERY_2026-12-22.md).
