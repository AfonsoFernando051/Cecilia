# Frente 4 · preparação da distribuição em 22/12/2026

**Decisão de lançamento — aguardar.** Ensaio local com homologação, sem cadastro pago, EAS Build, upload, alteração de produção ou envio às lojas. Base `a00f7e3` mais as mudanças desta frente. O [PR #128](https://github.com/AfonsoFernando051/Cecilia/pull/128) ainda aparecia aberto na consulta inicial. Na base, a auditoria encontrou [um alerta alto de parse5](https://github.com/advisories/GHSA-wp8c-jm64-5g84) na árvore de testes. Revalidar o lockfile com `pnpm audit` após a integração.

## Identidade e configuração

- Ambos usam `br.com.cecilia`, versão pública `1.0.0`. O APK de homologação anterior indicava código 1. O [app.json](../../apps/mobile/app.json) agora fixa `android.versionCode` 2 e `ios.buildNumber` "2". Conferir o histórico nas duas contas antes de reservar o número. Se necessário, escolher um número maior que ambos, ajustar os dois campos e recompilar.
- O [perfil de loja](../../apps/mobile/app.config.cjs) exige definir `CECILIA_STORE_BUILD=1` **antes do prebuild**. Mantém os links de convites e repertórios, bloqueia sobreposição, armazenamento legado e biometria no Android e mantém o bloqueio de alteração dos ajustes de áudio. Testar importação, exportação e recuperação de sessão em aparelho. O fluxo normal de APK continua separado.
- O [plugin](../../apps/mobile/store-signing-plugin.cjs) remove a assinatura de depuração do bloco release gerado. Falha se não reconhecer um único bloco esperado. Não guarda nem escolhe a chave de upload. Regenerar o projeto se mudar de perfil. Nunca reutilizar um diretório Android gerado para outro ambiente.
- O iOS informa as duas funções de reconhecimento de notas. A introspecção do Expo mostrou o domínio associado de homologação, sem Face ID ou áudio de fundo, e APNs em desenvolvimento. O aviso de ausência de `expo-system-ui` no prebuild requer conferir a aparência automática em Android. Nenhuma dependência adicionada.

## Reproduzir em cópia descartável

Usar um checkout isolado da revisão candidata com Node, pnpm, JDK e Android SDK. Não sobrescrever diretórios nativos de trabalho. Disponibilizar o Google Services do ambiente em `apps/mobile/google-services.json` e carregar a configuração protegida no shell antes de iniciar. Nunca colocar credenciais em `EXPO_PUBLIC_*`. Para homologação, usar a API real de homologação e seu domínio de convites. Para um candidato público, obter as origens aprovadas independentemente das variáveis do aplicativo.

| Variável | Verificação |
| --- | --- |
| `EXPO_PUBLIC_API_MODE` e `EXPO_PUBLIC_OFFLINE_DOWNLOADS` | `real` e `true`. A flag não comprova uso offline. |
| `EXPO_PUBLIC_API_URL` | HTTPS com caminho `/api/v1`. |
| `EXPO_PUBLIC_INVITATION_ORIGIN` | Origem HTTPS explícita, sem caminho ou porta não padrão. |
| `CECILIA_STORE_API_ORIGIN` e `CECILIA_STORE_WEB_ORIGIN` | Origens aprovadas, sem barra final ou caminho. Não copiar automaticamente da configuração em teste. |
| `CECILIA_LAST_BUILD` | Maior número já utilizado, inteiro decimal. Usar 0 apenas se nunca houve build. |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` e `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | No iOS, configurar o par correto ou omitir ambos para acesso por e-mail. |

Na raiz, interromper o processo se um comando falhar.

```sh
set -e
pnpm install --frozen-lockfile
export CECILIA_STORE_BUILD=1
node tooling/release/check.mjs mobile
node tooling/release/check.mjs ios
```

**Somente para candidato público**, executar também `node tooling/release/check.mjs store` antes de compilar. É uma verificação explícita, não um hook do Gradle. Ela rejeita os hosts conhecidos de homologação, configuração incompleta, origens divergentes e número reaproveitado. Não comprova propriedade dos domínios, acesso às lojas ou disponibilidade da API. O ensaio usa deliberadamente homologação e não serve para essa aprovação.

```sh
cd apps/mobile
pnpm exec expo export --platform ios --max-workers 1 --output-dir "$IOS_EXPORT_DIR"
pnpm exec expo prebuild --platform android --no-install
cd android
export NODE_ENV=production
./gradlew --max-workers=2 --no-daemon app:bundleRelease
AAB=app/build/outputs/bundle/release/app-release.aab
java -jar "$BUNDLETOOL" dump manifest --bundle="$AAB" --module=base
```

Definir `IOS_EXPORT_DIR` para um diretório novo e `BUNDLETOOL` para o JAR oficial verificado. No ensaio, usar [bundletool 1.18.3](https://github.com/google/bundletool/releases/tag/1.18.3). Conferir identificador, versão, SDKs, permissões, links, ausência de depuração e ausência de assinatura anterior. Validar o destino real no bundle JS. Em caso de divergência, descartar o candidato.

## Assinatura fora do repositório

Conforme o [fluxo Android por linha de comando](https://developer.android.com/build/building-cmdline), usar jarsigner no AAB. No ensaio, criar PKCS12 temporário em diretório privado com senha aleatória e alias de teste. Nunca registrar essa chave nas lojas. Para distribuição autorizada, usar a chave de upload sob custódia da equipe, com cópia de recuperação protegida. Os comandos abaixo solicitam a senha interativamente. Definir caminhos absolutos privados e um novo destino para o AAB assinado.

```sh
jarsigner -keystore "$KEYSTORE" -signedjar "$SIGNED_AAB" "$AAB" "$ALIAS"
jarsigner -verify -strict -keystore "$KEYSTORE" "$SIGNED_AAB" "$ALIAS"
java -jar "$BUNDLETOOL" validate --bundle="$SIGNED_AAB"
sha256sum "$SIGNED_AAB"
```

Conferir a impressão pública com o responsável. Para Android App Links e Google Sign-In usar os certificados correspondentes ao app efetivamente instalado, inclusive o de assinatura do Play quando aplicável. Nunca cadastrar o certificado de ensaio. Excluir a chave temporária após validar. Se houver erro de distribuição, suspender a promoção, corrigir, incrementar o build e repetir a verificação.

## Fichas e revisão

- [Google Play](GOOGLE_PLAY.md) reúne os textos, público, declarações, revisão e plano de capturas. Nome com 7 caracteres, resumo com 66 e descrição com 597. [Destaque em PNG](store/pt-BR/destaque.png) de 1024 × 500, RGB, com [fonte vetorial](store/pt-BR/destaque.svg) e [ícone 512](../../apps/web/src/app/icon.png). Conferir as [especificações de recursos gráficos](https://support.google.com/googleplay/android-developer/answer/9866151?hl=pt-BR).
- [App Store](APP_STORE.md) contém subtítulo com 29 caracteres, palavras-chave com 84 bytes, promoção com 109 caracteres, descrição e instruções separadas para revisão. [Ícone 1024](../../apps/mobile/assets/icon.png). Gerar as [capturas reais de iPhone e iPad](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) no candidato nativo.
- Nota de versão proposta para revisão — “Organize as músicas da celebração, combine tons e capotraste com o grupo e pratique com o afinador e o Treino vocal.”
- Confirmar suporte, política publicada, exclusão de conta, direitos do conteúdo, classificação, moderação, dados tratados pelos SDKs e credenciais restritas do avaliador. Não incluir dados pessoais, convites ou músicas de terceiros nas imagens. Não prometer uso offline antes de reiniciar em modo avião e testar o candidato.
- Ainda dependem da equipe as contas habilitadas, os certificados finais, os domínios e a aprovação editorial. No iOS são necessários Mac com Xcode, Team, perfil de distribuição, Archive e teste físico. Revisar login, Universal Links, privacidade dos SDKs e decisão sobre APNs. Não houve envio a TestFlight ou Play Console.

## Resultados locais

- `pnpm --filter @missa/mobile test --maxWorkers=2 --workerIdleMemoryLimit=650MB` passou em 105 suítes, 936 testes, em 223 s. Na primeira tentativa em paralelo à compilação houve pressão de memória, timeout e falha em `songs-language.test.tsx`. Na repetição isolada com a configuração do app passaram os 23 testes. O Jest sinalizou um worker que não encerrou espontaneamente na execução completa. Investigar com `--detectOpenHandles`. Nenhum limite de teste foi ampliado.
- `node tooling/release/check.test.mjs` passou nos 16 testes. Lint e typecheck mobile, formatação, instalação com lockfile congelado e verificação de dependências entre 1.870 módulos passaram.
- A exportação Expo para iOS concluiu com 4.266 módulos do app e 179 do leitor de PDF. Após ajustar a mensagem de microfone, conferimos a string nativa na introspecção do Expo. A exportação JavaScript não gera IPA.
- O ensaio Android começou antes da correção da mensagem do iOS. O prebuild com o plugin gerou os mesmos arquivos de manifesto e Gradle do ensaio. Recompilar a revisão integrada antes de qualquer distribuição.
- Gradle em modo offline com um worker concluiu em 17 min 32 s, 710 tarefas. Houve aviso de funcionalidades obsoletas para Gradle 10. O AAB contém arm64-v8a, armeabi-v7a, x86 e x86_64. Conferidos versão, pacote, ausência de depuração e assinatura prévia, permissões, dois links HTTPS e host de homologação no JavaScript.
- Assinatura de ensaio RSA 3072 descartada após uso. Passaram jarsigner em modo estrito, bundletool validate, geração de APK universal, apksigner e zipalign com páginas de 16 KB. Isso não testa a execução em kernel de 16 KB. SHA-256 do AAB assinado `6635315562b97b6f988a02d070699ecdaa5d118ca768ddc2af52df3879464107`.
- Instalação limpa no emulador Android 36.1 e abertura a frio em 3.019 ms. O sistema exibiu um aviso de demora da interface do Android. Após aguardar, foi possível navegar pela apresentação. Cinco prévias 1080 × 1920 dos passos iniciais, fichas e artefatos em `~/Downloads/cecilia-distribuicao-a00f7e3-b2/`. Conferência local com `sha256sum -c SHA256SUMS`. Faltam as capturas autenticadas do roteiro editorial e o aceite em aparelhos físicos.
