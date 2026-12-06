# Entrada com Google: configuração para homologação

"Continuar com Google" existe no app Android e iOS, no modo real ([ADR-012](../architecture/ARCHITECTURE.md)). É opcional: sem a configuração abaixo, o botão não aparece e o restante funciona. Nenhum passo usa client secret, e nada aqui deve entrar no repositório além de nomes de variáveis.

## 1. Identificadores do app

`apps/mobile/app.json` ainda não define `expo.android.package` nem `expo.ios.bundleIdentifier`. Escolha-os antes de criar as credenciais: o Google os confere.

## 2. Google Cloud Console

1. Crie ou escolha um projeto e configure a tela de consentimento OAuth. Em teste, inclua as contas de quem vai homologar. Os dados usados são os básicos (`openid`, e-mail e perfil).
2. Crie três clientes OAuth:

| Tipo | Informe | Onde o client ID é usado |
|---|---|---|
| Aplicativo da Web | nada além do nome | `GOOGLE_CLIENT_ID` no backend e `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` no app |
| Android | package e SHA-1 de cada chave que assina o app | em nenhum arquivo; basta existir |
| iOS | bundle identifier | `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` no app |

Registre o SHA-1 de **todas** as chaves usadas: a de depuração (`keytool -list -v -keystore apps/mobile/android/app/debug.keystore -alias androiddebugkey -storepass android`, depois do prebuild), a do serviço de build (`eas credentials`, se usar EAS) e a de assinatura do app do Play Console.

## 3. Variáveis

Backend (`backend/.env`):

```
GOOGLE_CLIENT_ID=<client ID Web>
```

O servidor precisa alcançar `https://www.googleapis.com` para obter as chaves de assinatura.

App (`apps/mobile/.env`):

```
EXPO_PUBLIC_API_MODE=real
EXPO_PUBLIC_API_URL=<endereço da API, terminando em /api/v1>
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<client ID Web>
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=<client ID iOS>
```

No Android, só o client ID Web é obrigatório. No iOS, os dois. Os valores são fixados no bundle; o do iOS também gera o esquema de URL no prebuild, então mudá-lo pede um novo build nativo.

## 4. Build

Expo Go não serve: a biblioteca tem código nativo. Use um development build, com `npx expo run:android` ou `npx expo run:ios` (este em macOS) em `apps/mobile`, ou o EAS.

## 5. O que validar em cada aparelho (Android e iOS)

- O build nativo compila com a biblioteca (não confirmado com o React Native 0.88).
- O botão aparece nas telas de entrada e de cadastro.
- Primeiro acesso cria a conta; sair e entrar de novo volta à mesma conta.
- Fechar a lista de contas não mostra erro.
- Um e-mail já cadastrado por senha mostra a orientação, e a senha continua funcionando.
- Fechar e reabrir o app mantém a sessão; após 15 minutos ela se renova; sair a encerra.
- Depois de sair, o aparelho volta a perguntar qual conta usar.
- Aparelho sem conta Google, sem Google Play Services e em modo avião mostram mensagem em pt-BR.
- Leitor de tela (TalkBack e VoiceOver) anuncia o botão e os erros.

## Se algo falhar

| Sintoma | Causa provável |
|---|---|
| No Android, a pessoa escolhe a conta e nada acontece | package ou SHA-1 não registrados, ou client ID que não é o Web. O Android entrega isso como desistência, por isso não há mensagem; veja o `logcat` |
| "A entrada com Google está indisponível" | `GOOGLE_CLIENT_ID` ausente, ou o servidor não alcança as chaves do Google |
| "O Google não confirmou sua conta" | `GOOGLE_CLIENT_ID` diferente de `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` |
| "Configuração incompleta" ao abrir o app | falta um dos client IDs; a tela diz qual |
