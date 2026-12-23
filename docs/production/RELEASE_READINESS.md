# Frente 1 · verificações antes da publicação

## Frente 1 · regressão das jornadas web em 20/12/2026

As [falhas da CI em 5eba6e0](https://github.com/AfonsoFernando051/Cecilia/actions/runs/50656246118) foram reproduzidas após integrar o PR #104 na base `322a20f`. No Chromium local, sete dos nove casos selecionados falharam antes da correção. Passaram a jornada de ministério a 390 px e a entrega simulada ao service worker.

| Jornada | Causa observada | O que o teste exige |
|---|---|---|
| [Playlist](../../apps/web/e2e-real/capo.spec.ts) e [repertório](../../apps/web/e2e-real/catalog.spec.ts) | O controle virou um botão com diálogo. O nome da playlist também aparece no atalho de reprodução. | Distinguir a playlist com uma música do atalho de reprodução. Abrir o diálogo pelo nome acessível, conferir a seleção prévia, tocar a casa, conferir o rádio, o tom e as posições e fechar com **Pronto**. Em D com casa 2, tocar em C. Remover o capo mantém D após recarga. Conferir também a publicação pelo músico e pelo convidado. |
| [Ministério](../../apps/web/e2e-real/ministry.spec.ts) | A lista de links de desktop esperava Ministério após Playlists e omitia Treino vocal. | Comparar a lista completa na ordem exibida a 390 e 1440 px, preservando as jornadas de criação, convite e permissões. |
| [Preferências](../../apps/web/e2e-real/notification-preferences.spec.ts) | As preferências passaram para **Perfil → Notificações → Sua conta** e a antecedência agora usa grupos de opções. | Acessar o link, confirmar rota e título, conferir 3 dias e 1 hora como padrões, mudança para 7 dias, respostas de gravação, reversão e aviso em falha de rede, persistência em nova sessão. |
| [Web Push](../../apps/web/e2e-real/web-push.spec.ts) | Dois cenários buscavam os avisos na raiz do Perfil. | Abrir a mesma tela pela interface. Conferir consentimento, bloqueio, renovação ao recarregar, desativação e saída da conta. |

### Resultado local

A primeira rodada depois da adaptação passou em sete casos e expôs o link ambíguo da playlist e o seletor antigo de antecedência. Depois das duas correções, os nove cenários passaram no Chromium em 1,6 minuto, com Next em modo real, API e PostgreSQL locais. ESLint das jornadas, TypeScript web, Prettier e `git diff --check` passaram.

### Reprodução

Na raiz, com as dependências e os navegadores do Playwright instalados, defina `TEST_DATABASE_URL` somente para um PostgreSQL descartável. O comando compila o Next em modo real e inicia a API e o proxy locais. Execute uma rodada por vez.

```sh
pnpm --filter @missa/web test:e2e:real capo.spec catalog.spec ministry.spec notification-preferences.spec web-push.spec --reporter=list
pnpm --filter @missa/web exec eslint e2e-real
pnpm --filter @missa/web typecheck
pnpm exec prettier --check apps/web/e2e-real
pnpm --filter @missa/web test:e2e:real --browser=all --reporter=list
```

Para a matriz completa, consulte os cinco trabalhos do [workflow de CI](../../.github/workflows/ci.yml) no último commit do PR. A simulação de entrega por CDP é exclusiva do Chromium. O teste de microfone simulado já exclui WebKit. O teste local de push não envia notificações a usuários nem comprova a entrega por provedores reais. As verificações de acessibilidade com axe, largura, tempos limite e política de repetição permanecem inalteradas.

## Histórico de 16/12/2026

Revisão de 16/12/2026 sobre `a22ae46`. A validação usa as dependências do repositório, Node, PostgreSQL e Playwright locais. Os testes usam identidades, chaves e músicas sintéticas. A aprovação técnica destes casos não encerra a [lista de liberação](RELEASE_CHECKLIST.md).

## Configuração por ambiente

Na raiz, execute somente o alvo correspondente no ambiente do componente, com as dependências instaladas. Injete as variáveis pelo gerenciador do ambiente. Nunca copie a chave da API para um build de cliente. O verificador não carrega arquivos .env automaticamente, não faz requisições e imprime apenas sucesso ou falha. Código 1 bloqueia a promoção. Verifique o alvo, os campos da tabela e a instalação local antes de repetir.

~~~sh
node tooling/release/check.mjs web
node tooling/release/check.mjs mobile
node tooling/release/check.mjs ios
node tooling/release/check.mjs api
~~~

| Alvo | O que a verificação cobre |
|---|---|
| Web | Exige `NEXT_OUTPUT=standalone`, `NEXT_PUBLIC_API_MODE=real` e `API_PROXY_TARGET` contendo somente uma origem HTTP ou HTTPS. A rede interna da API admite HTTP. A [configuração do Next](../../apps/web/next.config.mjs) bloqueia a distribuição standalone em demonstração mesmo sem o comando. Builds locais comuns mantêm a demonstração para desenvolvimento e testes. |
| Mobile | Exige `EXPO_PUBLIC_API_MODE=real`, `EXPO_PUBLIC_API_URL` HTTPS com caminho /api/v1 e `EXPO_PUBLIC_OFFLINE_DOWNLOADS=true` para o candidato com downloads. A origem dos convites, quando omitida, vem da API. Deve usar HTTPS sem porta personalizada. O comando não inspeciona um binário já compilado. |
| iOS | Aplica as verificações mobile e valida o formato dos dois IDs do Google, se a entrada estiver habilitada. Ver [ensaio do iOS](IOS_OPERATIONS_2026-12-20.md). |
| API | Reutiliza o [esquema do servidor](../../backend/src/config.ts) em produção e tenta importar a chave privada JWK. Requer emissor HTTPS, SMTP, ausência da caixa de desenvolvimento e origem do link de recuperação em WEB_ORIGINS. Veja [variáveis](../../backend/.env.example). Execute antes de empacotar, com tsx instalado. |

A [CI](../../.github/workflows/ci.yml) executa os testes com ambientes fictícios. Execute os comandos acima separadamente nas configurações reais antes de promover. Não há verificação de DNS, disponibilidade, entrega SMTP, validade de contas externas, assinatura de loja ou acesso efetivo ao banco.

## Privacidade e retenção

A exclusão utiliza a porta de conteúdo de conta da ADR-022. A [limpeza de notificações](../../backend/src/notifications/infrastructure/postgres-account-notifications.ts) ocorre na transação de eliminação. Apaga inscrições push, marcas de envio inclusive de eventos coletivos e preferências pelo ID da conta. O grupo e os registros dos demais membros permanecem. Uma falha reverte a transação. A execução seguinte volta a encontrar a conta vencida.

O teste inicial encontrou uma preferência, uma entrega e duas inscrições após o processamento. O [teste final](../../backend/test/account-deletion.integration.test.ts) inclui também um evento pessoal, duas sessões, outra conta, uma interrupção com rollback, repetição, cancelamento no instante limite e detecção de resíduo reintroduzido. O relógio do PostgreSQL é fixo dentro da transação do teste de limite.

O pedido continua reversível antes de 15 dias. No limite a recuperação é recusada. A rotina roda ao iniciar e por hora conforme a ADR-022. Uma indisponibilidade pode atrasar a execução. A decisão DEM-006 pede eliminação em até 15 dias. Ainda é preciso compatibilizar esse compromisso com a janela de desistência e o processamento assíncrono. Não se reduziu a janela de recuperação.

### Consultas de leitura

Em um banco autorizado, com conexão já configurada no cliente PostgreSQL e o schema correto, rode os arquivos a partir da raiz. Use uma conta de leitura e registre apenas os totais, ambiente, data e revisão.

~~~sh
psql -X -v ON_ERROR_STOP=1 -f backend/scripts/retention-audit.sql
psql -X -v ON_ERROR_STOP=1 -f backend/scripts/catalog-duplicates.sql
~~~

- **Retenção** — `due` conta pedidos vencidos ainda não processados. Se persistirem após a rodada, conferir o processo e a métrica de falhas de account_purge. `residual_accounts` conta contas marcadas como purgadas com dados de identificação divergentes, privilégios, credenciais, vínculos Google, tokens de redefinição, sessões sem revogação ou dados de notificações. O esperado é zero. Se positivo, investigar antes de promover e planejar saneamento controlado. A correção se aplica aos processamentos futuros. Não executa limpeza retroativa, nem verifica cópias de segurança ou aparelhos.
- **Catálogo** — DEM-057 agrupa publicadas por título e artista em campos separados, normalizando caixa, marcas diacríticas latinas e espaços. Retorna total publicado, grupos repetidos, músicas afetadas e tamanho do maior grupo repetido. O [teste](../../backend/test/catalog-duplicates.integration.test.ts) obteve 4, 1, 3 e 3, respectivamente. Um título em outro tom pode ser legítimo. Não unir versões nem alterar referências automaticamente. Os 59 grupos históricos do backlog não foram medidos de novo em dados reais.

## Firefox e afinador offline

O [artefato da execução 49869555726](https://github.com/AfonsoFernando051/Cecilia/actions/runs/49869555726/attempts/1) mostra a página offline aberta e o instrumento cromático selecionado. O Firefox aguardava um gesto para começar a captura. O teste esperava diretamente uma nota. O [cenário corrigido](../../apps/web/e2e-real/tuner.spec.ts) aceita o gesto quando solicitado e continua exigindo uma nota no orçamento original de 20 segundos. Não habilita autoplay à força nem repete tentativas em caso de falha.

As cinco repetições iniciais e as cinco posteriores passaram localmente. A situação intermitente foi identificada no artefato da CI. As repetições locais não demonstram que houve exigência de gesto em todas as execuções. Confirmar na CI após integrar o redesenho do afinador. Não extrapolar este cenário para o aceite de downloads no dispositivo físico.

## Reprodução local

Use TEST_DATABASE_URL apontando exclusivamente para PostgreSQL de teste descartável. Execute as suítes em sequência em máquinas com poucos recursos.

~~~sh
node --test tooling/release/check.test.mjs
pnpm deps:check
pnpm --filter @missa/backend lint
pnpm --filter @missa/backend typecheck
pnpm --filter @missa/backend test:integration
pnpm --filter @missa/backend build
pnpm --filter @missa/web lint
pnpm --filter @missa/web typecheck
pnpm --filter @missa/web test
pnpm --filter @missa/web test:e2e:real --browser=firefox tuner.spec.ts --repeat-each=5
NEXT_OUTPUT=standalone NEXT_PUBLIC_API_MODE=real API_PROXY_TARGET=http://api.internal:3001 pnpm --filter @missa/web build
~~~

## Evidências de 16/12/2026

| Verificação | Resultado local |
|---|---|
| Backend com PostgreSQL temporário | 1.066 testes em 111 arquivos passaram. Após ampliar os cenários de retenção, os 35 testes dos dois arquivos de exclusão e catálogo passaram novamente. |
| Web | 905 testes em 96 arquivos passaram. A compilação standalone em modo real com endereço de API sintético terminou com sucesso. |
| Configuração | 12 testes aprovados com ambientes isolados, inclusive recusa de demonstração e credenciais em URL. |
| Afinador Firefox | Cinco execuções após a correção com reinício, rede cortada e microfone simulado. |
| Engenharia | Build da API, lint e tipos de backend e web, limites de dependência, formatação dos arquivos de código e validação de espaços no diff passaram. |

O trabalho ficou em `codex/prontidao-release`. Na conferência local não houve sobreposição com as mudanças identificadas nas quatro frentes paralelas. A simulação de mesclagem de docs/BACKLOG.md com a branch de redesenho do afinador passou. Repetir a validação depois de integrar Web Push, incluindo novos canais. Não houve alteração de ambiente remoto, envio de mensagens, instalação de serviço pago ou publicação.
