# Frente 3 · Android em 20/12/2026

A base é a [develop em db1be72](https://github.com/AfonsoFernando051/Cecilia/commit/db1be72), após o PR #108. Os cinco jobs da [CI dessa revisão](https://github.com/AfonsoFernando051/Cecilia/actions/runs/50675417355) passaram antes da correção local dos testes. Esta rodada usou ferramentas locais, a homologação existente e a pasta de versões do Drive. Sem EAS, compra, inscrição na loja ou publicação em produção.

## Candidato para o celular

O arquivo `cecilia-homolog-db1be72-arm64.apk` já existia em Downloads. O Drive confirmou o envio à pasta Cecilia-Versoes. O nome identifica a revisão informada pelo build. Não foi feita uma comparação bit a bit com uma recompilação. SHA-256 do arquivo local:

```text
c06976f5e3119699d0e9b718c671fec12d2fbf833e75b14bde0dc85771e7dfb5
```

| Verificação | Evidência e limite |
|---|---|
| Pacote | `br.com.cecilia`, versão 1.0.0, código 1, ARM64, SDK mínimo 24 e alvo 36. O bundle contém o endereço HTTPS da API de homologação. |
| Assinatura | Assinatura válida com certificado Android Debug. Serve somente para testes. Para a loja, reservar código de versão, configurar a chave de upload e conferir o AAB e o certificado de distribuição. |
| Páginas de 16 KB | `zipalign -c -P 16 4` passou. Nas 29 bibliotecas ELF, os segmentos PT_LOAD têm alinhamento de pelo menos 16384 e deslocamentos congruentes com os endereços virtuais. Falta executar em dispositivo de 16 KB. |
| Permissões | O manifesto inclui microfone e notificações. Revisar a necessidade de sobreposição de janelas e das permissões de armazenamento até API 32 antes de distribuir. |
| Links | O arquivo público de associação respondeu 200 e inclui pacote e impressão digital do certificado. O emulador começou em modo avião e indicou `legacy_failure`. Após reconectar e pedir nova verificação, `pm get-app-links` retornou `verified`. Validar também com o certificado de distribuição. |
| Atualização ARM64 | A instalação com preservação de dados passou em Android API 36 x86_64 com tradução ARM. A inicialização falhou duas vezes. O SoLoader procurou `libreactnative.so` em x86_64, mas o arquivo contém a biblioteca para ARM64. Isso impede o aceite desse APK no emulador. |

## Como repetir

Usar o SDK local e o [procedimento de build](../development/DEPLOY.md#build-do-app-android). Manter `google-services.json` fora do Git. Antes de compilar, definir as variáveis no shell do build e verificar o host dos filtros de intenção gerados. Não substituir o arquivo de desenvolvimento do usuário.

```sh
export EXPO_PUBLIC_API_MODE=real
export EXPO_PUBLIC_API_URL=https://cecilia-homolog.fly.dev/api/v1
export EXPO_PUBLIC_INVITATION_ORIGIN=https://cecilia-homolog.fly.dev
export EXPO_PUBLIC_OFFLINE_DOWNLOADS=true
node tooling/release/check.mjs mobile
(cd apps/mobile/android && ./gradlew --offline --max-workers=2 app:assembleRelease -PreactNativeArchitectures=arm64-v8a)
# Com o diretório build-tools do SDK no PATH e APK apontando para o arquivo gerado
sha256sum "$APK"
aapt dump badging "$APK"
apksigner verify --print-certs "$APK"
zipalign -c -P 16 4 "$APK"
adb -s "$SERIAL" install -r "$APK"
adb -s "$SERIAL" shell am start -W -n br.com.cecilia/.MainActivity
adb -s "$SERIAL" shell pm get-app-links br.com.cecilia
```

Verificar a tela após iniciar. Nesta rodada, o Android informou `Status: ok` ao aceitar o comando, mas o processo caiu em seguida. Conferir o processo e os erros de inicialização sem arquivar logs com dados pessoais. Para o emulador x86_64, substituir a arquitetura por `x86_64`. Não distribuir essa variante interna como versão para celulares.

## Testes de código

A primeira rodada em 3401111 teve 641 falhas em 877 testes. Ela usou uma revisão anterior e não serve de aceite. Em db1be72, reproduzimos o problema com um teste pequeno. O helper de telas recebia um cliente simulado, mas herdava o modo real do ambiente e o descartava. Agora `renderApp` seleciona explicitamente o modo simulado. O helper `renderRealApp` e os testes de integração continuam no modo real. Nenhuma mudança no aplicativo distribuído, nos limites de tempo ou nas asserções anteriores.

A integração com PostgreSQL descartável passou em 9 testes de 6 arquivos. Inclui contas, ministérios, recorrência, catálogo, publicação, abertura de cópia com rede simulada indisponível e remoção após perda de acesso. O ambiente simula as APIs nativas.

```sh
pnpm --filter @missa/mobile lint
pnpm --filter @missa/mobile typecheck
pnpm --filter @missa/mobile test --maxWorkers=2 --workerIdleMemoryLimit=768MB
# Somente com TEST_DATABASE_URL apontando para PostgreSQL descartável
pnpm test:integration:mobile
```

## Resultado da correção e da compilação local

- O teste de isolamento falhou com a configuração real antes da correção. Depois, os 37 testes do helper e da tela de evento passaram com o ambiente real configurado e endereço de teste inválido. Lint e tipos passaram. A integração usa seu próprio ambiente e não depende de um endereço externo.
- Uma tentativa simultânea com o Gradle excedeu os 20 segundos de um caso de playlist. A tentativa serial atingiu o limite de heap do Node. Com o comando acima, o Jest reciclou os processos entre arquivos e passou em **884 testes de 100 arquivos** em 110,665 s. O Jest avisou que precisou encerrar um processo após a suíte. Não houve mudança nos limites de tempo, na cobertura mínima ou nas asserções.
- Diagnóstico adicional com `--runInBand --detectOpenHandles` nos dois arquivos de regressão e eventos. Os 37 testes passaram novamente em 146,028 s. O processo ficou aberto após o relatório e foi interrompido manualmente. O diagnóstico não identificou o recurso responsável. O aviso de encerramento do Jest permanece em investigação. Prettier, conferência de links locais e `git diff --check` passaram.
- Gradle local em modo offline, dois workers e `-PreactNativeArchitectures=x86_64` concluíram o build release em 13 min 38 s. Conferidos assinatura, arquitetura e endereço da API. A variante x86_64 foi usada apenas no emulador. A primeira abertura a frio levou 4,144 s em uma máquina sob carga. O Android exibiu um aviso de demora da interface do sistema durante a inicialização. Após aguardar, o app abriu. Uma medição isolada não representa o tempo de abertura em celular.

## Ensaio no Pixel emulado, Android 16 (API 36)

1. A apresentação abriu no passo 1 de 6. Conhecer o app, Pular e Explorar sozinho levaram ao cadastro. A conta sintética entrou no espaço pessoal. Pular no tour do Início liberou os atalhos. Na segunda sessão do emulador, o acesso por Já tenho conta abriu o mesmo perfil.
2. O afinador abriu pelo Início. Negar o microfone exibiu a orientação e a ação Permitir microfone. Autorizar uma vez fez aparecer Toque uma corda com referência 440 Hz. Após sair, AppOps mostrou duração encerrada da captura. Sem entrada de áudio real, não foi possível aferir a leitura de frequência.
3. A conta sintética recebeu um ministério isolado, sem convites para terceiros, e um evento de teste com duas músicas do catálogo existente, tom G e capotraste 2. A API confirmou dois itens publicados. Após baixar pelo atalho Downloads, a tela ofereceu renovar e remover. Não houve alteração das músicas do catálogo.
4. Em Perfil → Neste aparelho, a ativação solicitou permissão de notificações do Android. Após permitir, o botão mudou para Desativar neste aparelho. A segunda conta ainda não existia. O evento de ensaio privado tinha início previsto uma hora após o lembrete. Com o app em segundo plano, o sistema mostrou uma notificação do Cecília. O toque abriu o evento correto e a bandeja ficou sem avisos do app. Não surgiu outra notificação durante as verificações seguintes. Desativar devolveu o botão Ativar neste aparelho. Este ensaio usou FCM pela API de homologação, sem disparos a terceiros. Não abrange encerramento forçado ou restrições de bateria de fabricantes.
5. O atalho Treino vocal abriu a rotina Rápido. Pelo aviso de aquecimento no Início, a rotina Antes do evento começou com 1 minuto de respiração. A pausa mostrou 0:57 e Continuar. Pular avançou para Relaxamento, passo 2 de 6. Retomar e pausar mostrou 0:58. O emulador foi iniciado sem áudio. A reprodução audível das notas precisa de verificação física.

### Aceite offline com a API de homologação

Aplique o [roteiro de aceite](../development/OFFLINE_ACCEPTANCE.md) em ambiente descartável. Use a conta de coordenação para publicar e a segunda conta com o papel Músicos para testar a revogação. Na segunda sessão do emulador, a abertura a frio online levou 4,134 s. O Android confirmou a associação de links como `verified`.

| Ensaio | Resultado observado |
|---|---|
| Reinício completo | Encerramos o app, ativamos modo avião, desligamos Wi-Fi e dados e reiniciamos o Android com `adb reboot`. O identificador do boot mudou. Antes e depois, `airplane_mode_on` era 1 e o sistema não tinha rede padrão. O app abriu a frio em 4,833 s e mostrou Cópias neste aparelho, revisão 1 e prazo de validade. |
| Modo músico | A tela confirmou Cópia baixada, 1 de 2, tom G e capotraste na segunda casa. Subir meio tom mudou para Ab. A segunda música permaneceu em G. Voltar à primeira recuperou Ab com capotraste 2. A ação de voltar ao tom do evento estava disponível. |
| Vencimento | Ao adiantar o relógio do emulador oito dias e reabrir sem rede, apareceu Cópia vencida com Conecte-se para renovar, sem ação de abrir o modo músico. O relógio original e a sincronização automática foram restaurados. |
| Afinador | O atalho offline pediu permissão temporária e mostrou Toque uma corda, 440 Hz e as seis cordas, ainda sem rede. |
| Falha e recuperação | Um proxy indisponível somente no emulador impediu a atualização com modo avião desativado. Mesmo após publicar a revisão 2 na API e tentar reconectar, a revisão 1 continuava disponível. Removido o proxy, Tentar reconectar levou ao Início e Downloads mostrou Baixado · revisão 2 sem novo download manual. A API compartilhada ficou ativa. |
| Troca de conta | O logout retornou a Entrar. A conta convidada, no mesmo emulador e com acesso ao mesmo evento, viu Baixar repertório e não herdou a cópia da coordenação. |
| Revogação | A conta convidada baixou a revisão 2 e abriu a primeira música offline com capotraste na terceira casa. A coordenação revogou o vínculo enquanto a música estava aberta. Ao religar a rede, o app informou a perda de acesso e bloqueou a leitura. Após encerrar o processo e reabrir em modo avião, a lista mostrou Nenhuma cópia neste aparelho. |

O teste comprova a indisponibilidade da cópia pela interface após a revogação. Não houve perícia do armazenamento. A API aceitou pedidos de exclusão das duas contas pelo fluxo normal. A purga definitiva depende do prazo do produto. As credenciais temporárias locais foram removidas e a instância descartável foi encerrada.

## Decisão e limites

**Aceite funcional da variante x86_64 no emulador nos cenários acima. A distribuição pública permanece pendente.** O APK ARM64 disponível na [pasta de homologação](https://drive.google.com/drive/folders/1sm7cb4U5uPSRiqsSpfU72iRocqaz5ou_) precisa ser aberto em telefone compatível. Nenhum aparelho físico estava conectado. Antes da liberação:

- Repetir instalação limpa, atualização preservando dados, acesso com Google, convites e repertório compartilhado por link, TalkBack, notificações com tela bloqueada e reinício offline em telefone ARM64. Anotar fabricante, Android, versão, conectividade e resultado.
- Conferir uma corda real, recusa e nova permissão do microfone, saída do afinador e retorno à música. Ouvir notas do treino vocal e testar interrupção por chamada e retomada.
- Conferir a assinatura de distribuição, as permissões e o AAB conforme o [roteiro da Play Store](GOOGLE_PLAY.md). Os testes não modificaram a produção. Não houve criação de conta de loja ou contratação de recursos.
