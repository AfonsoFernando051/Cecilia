# Frente 2 · web em 20/12/2026

Base `develop` em `57f0217` (PR #106). Escopo restrito à homologação e aos testes. Nenhuma publicação em produção ou contratação de serviço. Foram usadas as máquinas existentes da Fly, sem ampliar capacidade. O consumo da infraestrutura existente continua sujeito ao plano da conta.

## Verificações na homologação

- [Afinador](https://cecilia-homolog.fly.dev/tuner) passou de 404 para 200 com `NEXT_PUBLIC_TUNER=on` na compilação. O worklet, o service worker, o treino vocal e a prontidão da API também responderam 200. A verificação HTTP da máquina web passou.
- O par VAPID foi gerado uma vez e enviado diretamente à API de homologação com o contato HTTPS da web. As três variáveis foram implantadas juntas. Não repetir a geração a cada publicação. Uma nova chave pública exige novas inscrições.
- Chrome em perfil descartável com permissão concedida para o ensaio e conta sintética. A consulta autenticada a `/api/v1/push/config` retornou 200 com chave pública. Em Perfil → Notificações, foi possível ativar, obter a opção de desativar e retornar ao estado inicial após desativar. Pedido de exclusão da conta registrado ao final. Nenhum aviso enviado a usuários.
- Para reverter uma falha da web, publicar a última revisão validada mantendo o afinador ligado e conferir a rota novamente. Para conter falhas de push, desativar o canal retirando as três variáveis em conjunto em janela autorizada, com o par original disponível para restauração. Conferir a prontidão da API e a indicação de indisponibilidade no Perfil.

## Regressões e cobertura

A [CI da base](https://github.com/AfonsoFernando051/Cecilia/actions/runs/50666368392) encontrou o primeiro acesso onde as jornadas esperavam o formulário. Na web, quem entrou por cadastro direto já conhece o app. A sessão pronta agora registra a apresentação vista. Isso evita que ela reapareça após sair ou pedir exclusão. A primeira entrada de outro navegador na moderação passa pelo botão de acesso existente. O aparelho de testes mobile limpa o armazenamento entre cenários e toca nesse botão apenas na primeira abertura, mantendo a sessão nas reaberturas.

O teste de atualização instala uma versão anterior sem afinador, verifica as duas versões com abas abertas, fecha os clientes antigos e verifica a remoção do cache anterior, um único registro, a página e o processador de áudio sem rede. Uma reabertura imediata pode continuar sob o worker antigo. A [revisão posterior do teste](IOS_OPERATIONS_2026-12-20.md#atualização-do-cache-da-web) fecha a aba de cada tentativa e confere a versão ativa.

Os testes de preferências usam teclado, verificam o foco, a gravação HTTP e o anúncio do resultado. O treino vocal verifica o acesso à Sirene. Ambos conferem largura de 320 px e acessibilidade automatizada no Chromium.

## Como repetir

Use PostgreSQL descartável em `TEST_DATABASE_URL`, dependências instaladas e navegadores do Playwright. Execute em série. Para testar o Edge ou o Chrome instalado, defina `E2E_CHROMIUM_PATH` com o caminho do executável apenas na execução Chromium. Isso também se aplica aos perfis persistentes.

```sh
node --test tooling/release/check.test.mjs
pnpm --filter @missa/web test app-shell.test onboarding tuner offline-worker offline-shell notifications-section browser-reminders warmup web-push-device
pnpm test:integration:mobile
pnpm --filter @missa/backend test:integration web-push
pnpm --filter @missa/web test:e2e:real worker-update.spec warmup.spec auth.spec account-deletion.spec notification-preferences.spec web-push.spec moderation.spec offline-acceptance.spec tuner.spec --reporter=list
```

## Aceite físico pendente

1. No Chrome, Edge, Firefox e Safari compatíveis, entrar com conta de teste e aceitar a permissão pelo Perfil. Agendar um aviso de evento privado, fechar as abas e confirmar chegada única, horário e destino ao tocar. Repetir com permissão negada, após sair e após trocar de conta. Verificar que a conta anterior não recebe novos avisos. Ver [limites do Web Push no iOS](../development/WEB_PUSH.md).
2. Com microfone real, conferir negação e nova permissão, leitura de uma corda, parada da captura ao sair e retorno à música. Tocar e interromper o exercício Sirene. Conferir os controles com leitor de tela.
3. Baixar o repertório, fechar todas as abas, reabrir online para concluir a atualização, ativar modo avião, encerrar o navegador e reiniciar o aparelho. Abrir Downloads, repertório e afinador sem rede. Registrar aparelho, versão e resultado antes de aprovar o uso offline.

WebKit automatizado não certifica Safari físico. O provedor simulado de push verifica exibição e clique de forma controlada. O ensaio de inscrição na Fly não comprova entrega externa.

## Resultados locais antes da abertura do PR

- Passaram 13 testes da configuração de release, 138 testes web selecionados e mais 34 de treino vocal e adaptador Web Push. Também passaram os recortes de tokens de design (361), notificações no app-core (41) e backend (124).
- Edge instalado em Linux, 14 de 14 jornadas aprovadas. Chrome instalado em Linux, 13 de 14 na primeira rodada. A primeira falha na troca do worker motivou a correção de reabertura descrita acima, validada no Edge.
- Os resultados posteriores, incluindo o navegador de cada job e a revisão testada, ficam no PR da branch `codex/frente-2-web`.
