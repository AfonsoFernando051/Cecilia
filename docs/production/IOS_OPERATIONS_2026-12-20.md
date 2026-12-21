# Preparação de iOS e operação · 20/12/2026

**Decisão técnica recomendada: manter a homologação e aguardar para abrir a produção.** Base `566a586`, após a integração do PR #110. O relatório distingue a configuração local, os serviços já implantados em homologação e os requisitos de distribuição. Não houve deploy, contratação, alteração de segredos, publicação de políticas ou envio às lojas.

## iOS

O arquivo local de desenvolvimento configurava o cliente Google Web sem o cliente iOS. O Expo conseguia exportar JavaScript, mas o adaptador de identidade rejeita o par incompleto no iOS. O alvo `ios` de [check.mjs](../../tooling/release/check.mjs) e a [proteção do Metro](../../apps/mobile/release-guard.cjs) agora usam a mesma validação. O teste de publicação falhou antes da correção. O empacotador real, chamado com `export:embed --platform ios --dev false` e só o ID Web, passou a recusar a operação antes de criar o arquivo. A mensagem mostra os nomes das variáveis sem reproduzir os valores.

O Google continua opcional. No Android, o ID Web sozinho continua aceito. O teste de formato não autentica os IDs nem confirma os registros no provedor. Para reproduzir a variante iOS com acesso por e-mail sem editar o ambiente do Android, execute em um subshell na raiz:

```sh
(
  export EXPO_NO_DOTENV=1 EXPO_NO_TELEMETRY=1
  export EXPO_PUBLIC_API_MODE=real EXPO_PUBLIC_OFFLINE_DOWNLOADS=true
  export EXPO_PUBLIC_API_URL=https://cecilia-homolog.fly.dev/api/v1
  export EXPO_PUBLIC_INVITATION_ORIGIN=https://cecilia-homolog.fly.dev
  export EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID='' EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=''
  node tooling/release/check.mjs ios || exit 1
  output=$(mktemp -d)
  pnpm --filter @missa/mobile exec expo export --platform ios --max-workers 2 --output-dir "$output/export"
)
```

A exportação para iOS passou com a API de homologação e acesso por e-mail. O ambiente Linux não permite executar Xcode, gerar um Archive assinado nem testar em simulador Apple. Não considerar o bundle uma instalação validada.

Na inspeção com `pnpm --filter @missa/mobile exec expo config --type introspect --json`, conferir apenas os campos necessários, sem publicar o JSON integral:

| Campo | Evidência |
|---|---|
| Identidade | `br.com.cecilia`, domínio associado `applinks:cecilia-homolog.fly.dev`. |
| Privacidade | O plugin do armazenamento seguro adicionava uma justificativa em inglês para Face ID, embora o cliente não use autenticação biométrica. O teste reproduziu a declaração indevida. Com `faceIDPermission: false`, a introspecção manteve o microfone em português e removeu a descrição de Face ID. Não havia modo de áudio em segundo plano. |
| Links | `/.well-known/apple-app-site-association` retornou 404. Conferir o Team ID autorizado e configurar `INVITATION_IOS_TEAM_ID` na web. Exigir resposta 200 com o identificador correto e os caminhos `/invite` e `/shared-setlist`. Testar o aplicativo encerrado e em segundo plano. A associação Android respondeu 200. |
| Notificações | O Expo declara `aps-environment=development`. O backend não possui entrega APNs. A declaração isolada não comprova entrega. Não anunciar push no iPhone. |

Antes da distribuição, validar em iPhone e iPad o login escolhido, a exclusão da conta, os links, o VoiceOver com texto ampliado, o afinador com microfone real e a [reabertura offline após reinício](../development/OFFLINE_ACCEPTANCE.md). Usar a [ficha da App Store](APP_STORE.md) para revisão de privacidade, autenticação, conteúdo e assinatura. Não usar os resultados do [Android emulado](ANDROID_ACCEPTANCE_2026-12-20.md) como aceite do iOS.

## Operação e privacidade

Amostra única em [homologação](https://cecilia-homolog.fly.dev). Não estabelece disponibilidade mensal nem percentis de desempenho.

| Verificação | Resultado |
|---|---|
| Web e API | As verificações privadas das duas máquinas passaram. HTTP 200 na raiz, em `/tuner`, `/delete-account`, `/api/v1/health`, `/api/v1/health/ready` e `/api/v1/health/operations`. Usar `/health` sob o prefixo da API. A variante `/health/live` retornou 404. |
| Métricas | `/metrics` e `/api/v1/metrics` públicos retornaram 404. Na porta interna 9091, os quatro alertas de erros HTTP, leituras lentas, purga e ausência de métricas estavam em zero. Nenhum descarte registrado. |
| Tarefas | A instância reportou 3 execuções bem-sucedidas de recorrências, 3 de purga, 3 de preenchimento de links, 155 de lembretes e um envio Android aceito. Contadores da instância não medem disponibilidade histórica. |
| Retenção | [Consulta de auditoria](../../backend/scripts/retention-audit.sql) em transação somente leitura na API de homologação, encerrada com rollback. Zero pedidos de exclusão vencidos e zero contas já purgadas com preferências, entregas ou inscrições residuais. Não certifica o ciclo de contas ainda no prazo. |
| Políticas | As rotas consultadas `/privacy` e `/terms` retornaram 404. As minutas têm campos sem aprovação. Aguardar titular, contato público, vigência, tratamento de dados sensíveis, menores, retenção e revisão dos fornecedores. Confirmar direitos do catálogo e fonte litúrgica com os responsáveis. |
| Dependências | `pnpm audit --json` e `pnpm audit --prod --json` reportaram 0 vulnerabilidades conhecidas em 1.361 e 957 dependências, respectivamente. |
| Continuidade | PostgreSQL 17 local descartável. Passaram restauração de dados sintéticos, recusa do destino ocupado e detecção de divergência. As três verificações do plano de promoção e reversão passaram sem executar uma promoção real. |

Antes de promover, identificar responsáveis e contatos de incidente, verificar recebimento de alertas, restaurar uma cópia autorizada em ambiente isolado e medir os objetivos de perda máxima de 24 horas e recuperação em até 8 horas. Validar o retorno às imagens anteriores sem desfazer migrações incompatíveis. Não interromper serviços compartilhados para simular falhas. O uso das máquinas existentes ficou sujeito ao plano da conta. Não foram criados recursos adicionais.

## Reprodução local

```sh
node --test tooling/release/check.test.mjs docs/production/automation/plan.test.mjs
pnpm --filter @missa/mobile typecheck
pnpm --filter @missa/mobile lint
pnpm --filter @missa/mobile test --maxWorkers=2 --workerIdleMemoryLimit=768MB
pnpm --filter @missa/web test --maxWorkers=2 apple-app-site-association assetlinks
pnpm --filter @missa/backend test --maxWorkers=2 observability purge notification-preferences
pnpm deps:check
RESTORE_TEST_PORT=54867 pnpm --filter @missa/backend test:restore
```

O teste de restauração exige ferramentas PostgreSQL no PATH e porta livre. Use apenas ambiente descartável. Os 14 testes do verificador, 3 do plano, 4 das rotas web e 14 do backend passaram. O recorte mobile de 68 testes inclui identidade, configurações e armazenamento seguro. Lint, tipos mobile e formatação dos arquivos de código passaram. A análise de 1.759 módulos e 7.900 dependências não encontrou violações.

## Resultados complementares

- Passaram **892 testes mobile em 100 arquivos** em 122,17 s, incluindo os 68 do recorte citado acima. Segue o aviso do Jest sobre um worker encerrado após a suíte. O processo principal terminou com código 0 e nenhuma asserção foi suprimida.
- No diretório `apps/mobile`, com o ambiente por e-mail acima e `NODE_ENV=production`, executamos também o empacotamento usado pelo build nativo. O resultado foi um `main.jsbundle` de aproximadamente 5 MiB e os arquivos auxiliares. A repetição com apenas um ID Web fictício falhou como esperado e não escreveu o bundle.

```sh
output=$(mktemp -d)
pnpm exec expo export:embed --platform ios --dev false \
  --entry-file "$(node -p "require.resolve('expo-router/entry')")" \
  --bundle-output "$output/main.jsbundle" --assets-dest "$output" --max-workers 2
```

### Atualização do cache da web

A [execução do PR #110](https://github.com/AfonsoFernando051/Cecilia/actions/runs/50700872751) registrou 35 jornadas aprovadas e uma falha no Chromium. O teste da troca do service worker esgotou os 15 segundos esperando a remoção do cache antigo. Essa mesma etapa passou na [execução da develop](https://github.com/AfonsoFernando051/Cecilia/actions/runs/50700937688). Os dois registros são anteriores às alterações locais deste relatório.

A aba de verificação podia virar cliente da versão anterior. Agora cada tentativa usa uma aba temporária e a fecha mesmo se a leitura falhar. Ao abrir a aba definitiva, o teste também compara o identificador do script ativo com o da versão instalada. Foram preservados o prazo, as verificações dos dois caches, o registro único, o corte da rede e a abertura do afinador com o processador de áudio. Não houve mudança no service worker distribuído.

Passaram 9 de 9 execuções com PostgreSQL descartável, três por navegador. Para repetir, defina `TEST_DATABASE_URL` e execute na raiz:

```sh
pnpm --filter @missa/web test:e2e:real worker-update.spec --browser=all --repeat-each=3 --reporter=list
```

A suíte completa local em Chromium, executada com `pnpm --filter @missa/web test:e2e:real --reporter=list`, passou em **36 de 36 jornadas** em 4,4 minutos. Lint do teste e tipos web passaram. O PostgreSQL descartável foi encerrado. A CI da base `566a586` terminou com os cinco jobs aprovados. A execução anterior do PR #110 terminou com falha apenas na integração do navegador. A alteração local ainda não passou pela CI remota.
