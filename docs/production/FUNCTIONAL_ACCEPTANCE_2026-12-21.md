# Frente 1 · Aceite funcional de 21/12/2026

Base [7d0ceac](https://github.com/AfonsoFernando051/Cecilia/commit/7d0ceac) mais as correções desta branch. A [CI da base](https://github.com/AfonsoFernando051/Cecilia/actions/runs/50809545999) não certifica estas alterações. Nenhuma publicação, serviço novo ou compra. Usamos ferramentas locais e a homologação já existente. O APK ARM64 do Drive e a web publicada continuam na revisão anterior às correções.

## Falhas e correções

- Web Audio podia lançar `NotSupportedError` na criação do contexto. A regressão falhou antes do ajuste. O exercício segue visualmente, sem áudio, e uma nova tentativa pode abrir o dispositivo.
- No app, uma exceção ao iniciar o áudio deixava o WAV e o tocador sem limpeza. O teste reproduziu o erro. A liberação agora tolera inicialização parcial, cancela o temporizador e tenta remover o arquivo mesmo se o dispositivo não responder.
- No Android, ao sair de Escalas, o sistema ainda indicava reprodução ativa depois de dois segundos em duas tentativas. Na versão instalada do Expo, `remove()` retira o tocador do registro. O teste que exige uma pausa antes da remoção falhou com zero chamadas. Agora a parada pede pausa explícita, remove o tocador mesmo em caso de erro e ignora chamadas repetidas.
- Perfil mobile falhou em 1 de 902 testes. A resposta simulada chegava após 100 ms e podia preceder a verificação da mensagem de carregamento. O teste agora controla a resposta e verifica também a ausência do Google enquanto carrega e a saída do carregamento após renderizar. Sem mudanças no login, nos limites ou nas exclusões de testes.

## Android em emulador

Pixel API 36.1 x86_64 em cópia isolada do dispositivo virtual de teste. Build Gradle local com API real de homologação e downloads habilitados. Instalação sobre versão anterior com `adb install -r`. App Links passou de 1024 para `verified` após reconectar e pedir nova verificação. As contas temporárias usam domínio reservado de teste. Nenhum convite enviado a terceiros.

1. Em Meu espaço, publicar um evento privado de teste com uma música em G e capotraste na segunda casa. Baixar a revisão 1 no app.
2. Encerrar o processo, ativar modo avião, desligar Wi-Fi e dados e reiniciar o sistema. Conferir mudança do identificador de boot, `airplane_mode_on=1` e `Active default network: none`. Na primeira tentativa ainda havia rede durante a transição antes de reiniciar. Na segunda, ausência de rede confirmada antes e depois.
3. O modo músico abriu a cópia nas duas inicializações. A tela mostrou G com posição F. Subir meio tom mudou para Ab com posição F# e manteve a casa 2. Ao abrir de novo após o segundo reinício, voltou ao tom do evento.
4. No afinador offline, negar a permissão apresentou orientação e botão para tentar novamente. Com permissão temporária, a tela mostrou 440 Hz e pediu uma corda. O AppOps indicou captura em curso e, ao voltar, duração encerrada. A música preservou a transposição pessoal ao voltar do afinador.
5. Com rede, iniciar Escalas. O Android mostrou um tocador ativo, zero em segundo plano e zero ao voltar com o botão Continuar. O toque para continuar retomou a reprodução. A saída virtual não permite avaliar o som ouvido.

Os tempos de inicialização a frio de 8.049 e 6.690 ms são do processo no emulador sob carga, com avisos de lentidão do System UI. Não medem o intervalo entre tocar no repertório e enxergar a primeira cifra. O RNF03 continua sem aceite físico. Os dois reinícios ocorreram antes da última alteração de pausa do tocador.

No APK recompilado, a sessão da segunda conta de teste sobreviveu à atualização. Repeti Escalas duas vezes. A contagem de tocadores em estado `started` pelo `dumpsys audio` passou de 1 para 0 em até dois segundos após Voltar tanto pelo botão da tela quanto pelo comando do Android. Antes da correção permanecia em 1 na mesma amostragem. O sistema aceitou os pedidos de exclusão das duas contas de teste (HTTP 202). Isso indica agendamento, sem comprovar a purga futura.

## Evidências automatizadas

Na última rodada de cada suíte, 4.564 testes de clientes, backend e pacotes passaram, além de 9 testes de integração mobile e 155 execuções de jornadas web. As 155 incluem repetições dos mesmos cenários em navegadores diferentes. As três exclusões preexistentes estão fora da soma.

| Execução | Resultado |
| --- | --- |
| Web | 1.080 testes em 112 arquivos |
| Mobile | 903 testes em 100 suítes após as correções |
| Integração mobile com PostgreSQL | 9 testes em 6 suítes. Recursos nativos simulados |
| Pacotes | 569 chords, 593 domain, 55 sync, 739 app-core |
| Backend | 625 testes unitários |
| Demonstração Chromium | 18 jornadas de treino vocal, afinador, modo músico, rolagem e troca entre contas |
| Chrome e Edge instalados em Linux | 16 de 16 em cada, com API local e build corrigido |
| Chromium | 36 de 36 na repetição final |
| Firefox | 35 aprovados, uma exclusão prevista |
| WebKit | 34 aprovados, 2 exclusões já previstas pela suíte |
| Estática | Lint e tipos dos dois clientes, limites de dependências e formatação dos arquivos alterados |

Na primeira execução em três motores com compilação em paralelo, 63 passaram, 43 falharam e 2 foram ignorados. O Chromium passou nas 36 jornadas com a compilação iniciada antes das correções. O Firefox excedeu 30 segundos em oito jornadas. O WebKit não carregou a biblioteca ICU 74. Repeti com a instalação local compatível de WebKit, apontando PLAYWRIGHT_BROWSERS_PATH para a pasta de navegadores preparada no computador. No Firefox, a segunda execução sob carga teve 34 aprovações, uma exclusão e um timeout ao simular atualização adulterada. Em série, sem o emulador e sem Gradle, o Firefox passou nas 35 jornadas aplicáveis, inclusive atualização adulterada. A integração mobile também falhou inicialmente em retiro e catálogo e passou nas nove jornadas ao repetir sem Gradle. Não aumentamos timeouts nem removemos verificações. Em diagnóstico isolado com Jest em série, o processo do teste do perfil ficou aberto após o relatório e foi interrompido. A suíte completa com dois workers terminou normalmente.

O recorte dos navegadores instalados cobre exclusão de conta, autenticação, capotraste, convites, preferências, reabertura offline, links de repertório, afinador, aquecimento vocal, push e atualização do worker. A entrega de push no worker é simulada apenas em Chromium. Firefox e WebKit não executam esse caso. WebKit também não executa a leitura de microfone simulado. Os ensaios de recuperação de senha usam caixa de saída local.

## Reprodução

Usar Node 22, dependências do lockfile, navegadores compatíveis e PostgreSQL 17 descartável em loopback. Definir TEST_DATABASE_URL somente para o banco de teste. Não executar contra dados reais. Usar um comando de cada vez no computador de desenvolvimento e aguardar o fim das compilações.

```sh
pnpm --filter @missa/web lint
pnpm --filter @missa/web typecheck
pnpm --filter @missa/mobile lint
pnpm --filter @missa/mobile typecheck
pnpm deps:check
pnpm --filter @missa/web test --maxWorkers=2
pnpm --filter @missa/mobile test --maxWorkers=2 --workerIdleMemoryLimit=768MB
pnpm test:integration:mobile
for package in chords sync domain app-core backend; do
  pnpm --filter "@missa/$package" test --maxWorkers=1 || exit 1
done
for browser in chromium firefox webkit; do
  pnpm --filter @missa/web test:e2e:real --browser="$browser" --reporter=list || exit 1
done
export NEXT_PUBLIC_API_MODE=demo NEXT_PUBLIC_TUNER=on
pnpm --filter @missa/web build
pnpm --filter @missa/web test:e2e 'warmup.spec|tuner.spec|cross-account.spec|auto-scroll.spec|song-musician-mode.spec' --workers=1 --reporter=list
```

Para Chrome ou Edge, em um shell sem as variáveis de demonstração, definir E2E_CHROMIUM_PATH com o executável local e rodar o recorte abaixo.

```sh
pnpm --filter @missa/web test:e2e:real 'auth.spec|offline-acceptance.spec|tuner.spec|web-push.spec|warmup.spec|worker-update.spec|notification-preferences.spec|capo.spec|account-deletion.spec|invitation-link.spec|shared-setlist.spec' --reporter=list
```

Para o [build Android](../development/DEPLOY.md#build-do-app-android), usar cópia isolada, configuração de homologação e a chave de teste existente. Após o prebuild, em apps/mobile/android, executar `./gradlew --offline --max-workers=2 --no-daemon app:assembleRelease -PreactNativeArchitectures=x86_64`. Usar apenas no emulador compatível. Para o telefone gerar o binário ARM64 separadamente.

## Aceite ainda necessário

- [ ] Android ARM64 e Safari em iPhone. Repetir o [roteiro offline](../development/OFFLINE_ACCEPTANCE.md) após reinício em modo avião. Cronometrar da seleção à primeira cifra em aparelho de referência, meta de até 2 s. Conferir atualização sem perder sessão nem downloads.
- [ ] Conferir com instrumento real, saída de som, fones, interrupção por chamada, retomada manual, leitor de tela e uso prolongado durante ensaio, registrando consumo de bateria e aquecimento.
- [ ] [Notificações](WEB_ACCEPTANCE_2026-12-20.md). Agendar lembrete privado com conta controlada, fechar navegador e bloquear telefone. Confirmar horário, entrega única, abertura no evento correto, revogação de permissão e ausência de avisos da conta anterior após troca. Nenhum push externo disparado nesta rodada.
- [ ] Repetir login Google, recuperação por e-mail real e links nas plataformas físicas autorizadas. WebKit automatizado não certifica Safari. Sem aparelho físico conectado ao ADB e sem ambiente Apple nesta rodada.

Manter a homologação até concluir os aceites físicos. Registrar revisão, aparelho, sistema, navegador, duração e resultado sem conteúdo musical ou dados de conta.
