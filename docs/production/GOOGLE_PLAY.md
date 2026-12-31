# Google Play · preparação da primeira versão

[Frente 10 · reavaliação do piloto web e Android em 23/12/2026](PILOT_2026-12-23.md)

[Frente 4 · distribuição e ensaio do build 2 em 22/12/2026](DISTRIBUTION_2026-12-22.md)

[Frente 3 · validação Android de 20/12/2026](ANDROID_ACCEPTANCE_2026-12-20.md)

Base auditada em 16/12/2026 · `257bc42` · Android · pt-BR. **Pré-publicação.** Este guia não registra conta criada, aplicativo enviado, assinatura verificada ou publicação aprovada. A preparação documental e os testes locais independem de uma nova inscrição. A [conta Google Play](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en) tem taxa de cadastro. Se não houver conta elegível já disponível, pare antes dessa etapa. Não assumir despesas.

## Lançar uma versão com um comando

Pedido do usuário em 30/12/2026 (DEM-171). [`scripts/release-android.sh`](../../scripts/release-android.sh) compila a tag em cópia separada, assina, confere e envia o AAB como **rascunho** ao teste fechado. Publicar continua sendo um passo manual no console. Não usa o EAS (ADR-044) nem dependência nova: fala com a [API da Google Play](https://developers.google.com/android-publisher).

### Preparação única

1. No Google Cloud, num projeto da conta do app, ativar a **Google Play Android Developer API** e criar uma conta de serviço só para isso, sem papel no projeto. Não reaproveitar a do Firebase, que fica no servidor. Criar uma chave JSON.
2. No Play Console, em **Usuários e permissões**, convidar o e-mail da conta de serviço só para o Cecília, com a permissão de lançar em faixas de teste. Sem permissão de produção.
3. Baixar o JAR do [bundletool](https://github.com/google/bundletool/releases).
4. Guardar a chave JSON, a de upload e o bundletool fora do repositório e definir no perfil do shell:

| Variável | Valor |
|---|---|
| `ANDROID_HOME` | Pasta do SDK do Android |
| `CECILIA_UPLOAD_KEYSTORE` e `CECILIA_UPLOAD_KEY_ALIAS` | Arquivo e alias da chave de upload |
| `CECILIA_PLAY_SERVICE_ACCOUNT` | Arquivo JSON da conta de serviço |
| `CECILIA_BUNDLETOOL` | JAR do bundletool |
| `CECILIA_PLAY_TRACK` | Opcional. Nome da faixa; o padrão é `alpha`, o teste fechado inicial |

A senha da chave de upload é pedida na hora. `CECILIA_UPLOAD_KEYSTORE_PASSWORD` também é aceita, de preferência vinda de um cofre, e não chega ao processo de compilação. A senha da chave deve ser a mesma do arquivo, como no PKCS12.

### A cada versão

1. Na `develop`, pôr em `app.json` a versão da release e aumentar `android.versionCode` e `ios.buildNumber`, iguais. A tag deve ser `v` mais essa versão.
2. Fazer a [release](../development/GIT_FLOW.md#release) e esperar a CI da `main`. Publicar antes o servidor, se o app depender dele.
3. No commit da tag (`git switch --detach vX.Y.Z`), com as novidades em pt-BR num arquivo fora do repositório, de até 500 caracteres:

   ```sh
   scripts/release-android.sh ~/novidades.txt
   ```

4. No console, abrir o rascunho, tratar a proteção automática ([APK no site](#apk-no-site)), revisar e publicar.

O script recusa antes de compilar: tag ausente ou diferente da versão, mudança fora do commit, CI que não está verde, código já usado, faixa de produção ou com outro rascunho e senha errada. O AAB fica em `dist/android/`. Se só o envio falhar, ele mostra o comando para reenviar. `--build-only` compila e assina sem enviar; sem a conta de serviço, informe `CECILIA_LAST_BUILD`.

O pacote sai só para `arm64-v8a` e `armeabi-v7a`, os processadores de celular. A 1.5.1 levou também `x86` e `x86_64`, de emulador, e o APK do site passou de 63 MB para 121 MB. O script recusa um pacote com outros processadores.

**Ensaio.** Em 31/12/2026 a 1.5.1 (8) foi compilada e assinada com `--build-only` e enviada como rascunho com `tooling/release/play-store.mjs send`, na máquina de publicação. Falta rodar as duas partes num só comando.

## O que já existe e o que conferir

| Tema | Evidência | Decisão antes do envio |
|---|---|---|
| Identidade | [app.json](../../apps/mobile/app.json) declara `br.com.cecilia`, esquema `missa-musica` e ícones. | Confirmar titularidade e disponibilidade do pacote na conta correta. Reservar a próxima versão e um `versionCode` superior ao último enviado. O Expo agora declara 1.0.0 (2). Verificar o manifesto gerado. |
| Compilação | [Guia Android](../development/DEPLOY.md#build-do-app-android) descreve APK local arm64. A [guarda](../../apps/mobile/release-guard.cjs) rejeita bundle de publicação em demonstração. | O Gradle gerado não é versionado. Não inferir assinatura ou SDK a partir do APK de teste. A entrega de loja exige conferir o AAB efetivo. |
| Login e links | [Configuração Expo](../../apps/mobile/app.config.cjs) deriva o host HTTPS. A [rota web de associação](../../apps/web/src/app/.well-known/assetlinks.json/route.ts) retorna 404 sem impressão digital válida. | Cadastrar certificados corretos para Google e links. Testar o binário distribuído pela loja, cuja assinatura pode diferir da local. |
| Lembretes e áudio | [Plugins nativos](../../apps/mobile/app.json) incluem notificações e microfone. [ADR-044](../architecture/ARCHITECTURE.md) registra FCM e a diferença entre avisos em primeiro e segundo plano. | Confirmar ícone, permissões, cancelamento e destino do toque em instalação limpa. Não divulgar lembretes antes do aceite. |
| Conteúdo enviado por usuários | A [regra BR05](../product/BUSINESS_RULES.md) admite moderação sem registro individual de licença. | Confirmar autorização do catálogo e enquadramento de conteúdo gerado por usuários. A moderação editorial não comprova direitos. |

## Sequência de preparação

1. **Conta e alcance.** Identificar organização ou conta pessoal, país, contato público e titular. Para contas pessoais abertas após 13/11/2023, o [teste fechado exigido pelo Google](https://support.google.com/googleplay/android-developer/answer/14151465) requer pelo menos 12 participantes inscritos continuamente por 14 dias antes de solicitar acesso à produção. Confirmar a elegibilidade e as exigências no console. O teste interno não substitui esse período.
2. **Configuração do candidato.** Usar `EXPO_PUBLIC_API_MODE=real`, `EXPO_PUBLIC_API_URL` com HTTPS e `/api/v1`, `EXPO_PUBLIC_INVITATION_ORIGIN` apontando ao site correspondente e `EXPO_PUBLIC_OFFLINE_DOWNLOADS=true` para o fluxo aprovado. Conferir o projeto Firebase de `br.com.cecilia` e [Google Sign-In](../development/GOOGLE_SIGN_IN.md). A chave da conta de serviço fica somente no backend. Não versionar arquivos de credenciais, keystores, tokens nem o arquivo Firebase local.
3. **Assinatura.** Seguir [Play App Signing](https://developer.android.com/studio/publish/app-signing). Separar a chave de upload da chave que assina o aplicativo instalado, guardar recuperação em cofre e confirmar os responsáveis. Se o bloco `release` usar `signingConfigs.debug`, interromper. Definir a configuração persistente no processo de build para sobreviver à regeneração do projeto nativo. Um APK chamado release não prova a assinatura.
4. **AAB.** Em checkout descartável, gerar o projeto conforme o guia Android. Com assinatura configurada, em `apps/mobile/android` executar `./gradlew app:bundleRelease`. Conferir `app/build/outputs/bundle/release/`, código da versão, permissões mescladas, ABIs e certificado com `keytool -printcert -jarfile CAMINHO_DO_AAB`. Comparar localmente a impressão digital com a chave de upload. Não publicar o relatório completo. Revalidar o [nível de API exigido](https://developer.android.com/google/play/requirements/target-sdk), atualmente Android 16/API 36 para uma nova publicação comum, e a [compatibilidade de páginas de 16 KB](https://developer.android.com/guide/practices/page-sizes) de todas as bibliotecas nativas.
5. **Vínculos da instalação Play.** Conferir SHA-1 do certificado de assinatura da loja no cliente OAuth Android. No site, disponibilizar SHA-256 da assinatura que chega ao usuário via `INVITATION_ANDROID_SHA256`. Verificar o JSON em `/.well-known/assetlinks.json` sem redirecionar. Testar `/invite` e `/shared-setlist` com app aberto, encerrado, após login e com código inválido. Não registrar links reais.
6. **Teste e decisão.** Rodar o [aceite](ACCEPTANCE_TESTS.md) em instalação limpa e atualização, com [TalkBack](ACCESSIBILITY.md). Validar o relatório de pré-lançamento se disponível na conta. Guardar versão, hash do artefato, modelo, SO, resultado, problemas e responsável. Só promover após aprovação explícita. Se houver falha crítica, suspender a promoção e preparar uma correção com novo código da versão.

## Ficha proposta em português

**Nome** · Cecília

**Descrição curta** · Organize repertórios, escolha os tons e ensaie com seu ministério.

**Descrição completa**

> Prepare a música de missas, ensaios e encontros. Comece em seu espaço pessoal ou reúna o ministério para trabalhar no mesmo repertório.
>
> Encontre músicas na Biblioteca, organize a ordem e defina o tom de cada item. Ao publicar, a coordenação disponibiliza a revisão para a equipe.
>
> No modo músico, ajuste o tamanho da letra, o tema e o tom de leitura. Crie playlists para estudar e abra os desenhos de acordes de violão. O afinador e o Treino vocal usam o microfone somente quando você escolhe usá-lo.
>
> É preciso entrar em uma conta. Use uma conexão para consultar a Biblioteca, editar e publicar.

Acrescentar **somente após o ensaio sem rede aprovado no candidato** — “Antes de sair, baixe o repertório publicado ou sua playlist. A cópia vale sete dias a partir da última conferência com o servidor.”

**Categoria sugerida** · Música e áudio. Confirmar com o responsável. Não usar o texto de pré-publicação como evidência de homologação.

### Materiais para captura

Seguir as [especificações do Play Console](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en). O [ícone fonte](../../apps/mobile/assets/icon.png) é RGB 1024 × 1024. Preparar arquivo próprio de loja em PNG 512 × 512 e gráfico de destaque 1024 × 500. Para telefone usar, por exemplo, quatro capturas 1080 × 1920 da versão real. Produzir as telas de tablet nos aparelhos suportados. Não reutilizar imagens da web.

| Ordem | Tela | Legenda opcional | Conferência |
|---|---|---|---|
| 1 | Início com evento fictício | Encontre o próximo ensaio | Sem nomes ou locais reais |
| 2 | Biblioteca | Escolha as músicas | Somente material próprio autorizado |
| 3 | Repertório publicado | Combine a ordem e os tons | Ocultar códigos de convite e links |
| 4 | Modo músico | Ajuste a leitura para tocar | Exemplo musical sintético, fonte legível |

## APK no site

Pedido do usuário em 29/12/2026 (DEM-156): oferecer o APK na apresentação enquanto o app está em teste fechado.

1. Ao enviar o AAB para um canal de teste, **desligar a proteção automática nesta versão**: nas melhorias do app bundle, abrir as informações de “Proteção automática” e escolher desativá-la para o lançamento. Com a [verificação do instalador](https://support.google.com/googleplay/android-developer/answer/10183279) ligada, o app instalado pelo site só pede para obtê-lo na Google Play. A versão seguinte volta a ter a proteção: repetir a cada envio enquanto houver APK no site. A 1.2.0 (5), enviada em 28/12/2026, tem a verificação ligada e não serve para o site.
2. Usar o APK **assinado pela Google Play**, e não o compilado localmente. No Play Console, abrir o Explorador de pacotes de apps, escolher a versão e conferir, em Detalhes, que não há verificação do instalador. Em Downloads, baixar o “APK universal e assinado”. Com outra assinatura, a pessoa teria de desinstalar o app, e perder as cópias offline, para passar à Google Play. O login com Google e a abertura dos links também dependem desse certificado.
3. Conferir com `apksigner verify --print-certs` que o certificado é o da assinatura do app no console e está em `/.well-known/assetlinks.json`.
4. Instalar esse arquivo num aparelho sem o Cecília, fora da Google Play. Conferir a abertura, o login, os links, o afinador e os lembretes. **Fazer isso antes da release:** ao ser lançada como a mais recente, ela chega ao site na hora. Para testar já com a release criada, marcá-la como pré-lançamento, que o endereço do site ignora, e promovê-la depois.
5. No repositório público [Cecilia-APKS](https://github.com/AfonsoFernando051/Cecilia-APKS), que guarda só os APKs porque o do código é privado desde 30/12/2026, criar a release `vX.Y.Z` depois da tag do código. Anexar o arquivo **sempre com o nome `cecilia.apk`**, sem o qual o botão do site deixa de funcionar, e anotar o SHA-256 na descrição.
6. `NEXT_PUBLIC_ANDROID_APK_URL`, em `[build.args]` de `apps/web/fly.production.toml`, aponta para `https://github.com/AfonsoFernando051/Cecilia-APKS/releases/latest/download/cecilia.apk`, que entrega sempre a release mais recente. Uma versão nova não exige mudar o endereço nem publicar a web. Para fixar uma versão, usar `https://github.com/AfonsoFernando051/Cecilia-APKS/releases/download/vX.Y.Z/ARQUIVO.apk`. Outros formatos são ignorados.
7. Conferir que o endereço abre sem login no GitHub e entrega o arquivo com o SHA-256 da release. Quem instalou pelo APK não recebe atualização automática.

Quando a ficha for pública, definir `NEXT_PUBLIC_GOOGLE_PLAY_URL`. O botão da loja substitui o do APK.

## Declarações e acesso à revisão

- [ ] Preencher classificação indicativa, público, anúncios, acesso restrito e dados de contato com o responsável. Revisar a [Segurança dos dados](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en) contra o [inventário](DATA_INVENTORY.md) e o binário, incluindo SDKs, conta, conteúdo enviado, token FCM e diagnóstico. Verificar localmente o processamento do áudio antes de declarar seu tratamento.
- [ ] Publicar a política revisada em endereço público HTTPS e garantir acesso pelo app. A [exclusão](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en) precisa funcionar pelo app e pela web. Testar `/delete-account` → entrar → Perfil → Excluir minha conta em navegador sem o app instalado. A [página pública](../../apps/web/src/features/account-deletion/delete-account-info.tsx) orienta e leva ao login. Abrir a página por si só não exclui dados.
- [ ] Conferir a [política para contribuições](https://support.google.com/googleplay/android-developer/answer/9876937?hl=en). Documentar aceite dos termos antes de enviar, denúncia, tratamento de abusos e, se o conteúdo for público nos termos da política, denúncia de usuários e bloqueio. Uma denúncia de música isolada não demonstra esses fluxos. Registrar lacunas antes de liberar contribuições públicas.
- [ ] Reservar conta de revisão sem administração global, sem dados reais e com repertório sintético publicado. Fornecer acesso em campo restrito do console. Orientação sugerida ao avaliador — “Entre com a conta fornecida. Abra Início, selecione o ensaio e abra o modo músico. No Perfil, confira as opções da conta. Negar o microfone mantém as demais funções disponíveis.” Disponibilizar conta descartável distinta para o teste de exclusão.
- [ ] Anexar ao registro de liberação os links internos de evidência sanitizada. Campos mínimos — versão, build, data, canal, dispositivo, conta de teste por função, resultado e decisão.
