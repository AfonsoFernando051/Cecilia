# Entrada com Google: configuração para homologação

No iOS, rode `node tooling/release/check.mjs ios` na raiz com as variáveis exportadas pelo shell. A verificação não lê o arquivo `.env`. Para acesso só por e-mail, deixe os dois IDs vazios no ambiente efetivo do Expo. Um ID Web herdado de um build Android sem o ID iOS impede o empacotamento de publicação. O comando `expo export` comum da CI verifica a compilação e não substitui esta conferência. Veja o [ensaio de homologação](../production/IOS_OPERATIONS_2026-12-20.md).

"Continuar com Google" existe na web, no app Android e no iOS, no modo real ([ADR-012](../architecture/ARCHITECTURE.md) e [ADR-029](../architecture/ARCHITECTURE.md)), e quem já tem conta pode vincular o Google no Perfil. É opcional: sem a configuração abaixo, o botão não aparece e o restante funciona. Nenhum passo usa client secret, e nada aqui deve entrar no repositório além de nomes de variáveis.

## 1. Identificadores do app

`apps/mobile/app.json` define `expo.android.package` e `expo.ios.bundleIdentifier` como `br.com.cecilia`, desde 16/12/2026 (DEM-080). Use exatamente esse valor nas credenciais: o Google o confere, e trocá-lo depois da publicação nas lojas não é possível. Um cliente criado para o identificador antigo, `br.com.missamusica`, precisa receber o novo. Desinstale do aparelho o app antigo, que ficaria instalado ao lado do novo.

## 2. Google Cloud Console

1. Crie ou escolha um projeto e configure a tela de consentimento OAuth. Em teste, inclua as contas de quem vai homologar. Os dados usados são os básicos (`openid`, e-mail e perfil).
2. Crie três clientes OAuth (a web usa o do tipo Aplicativo da Web):

| Tipo | Informe | Onde o client ID é usado |
|---|---|---|
| Aplicativo da Web | **Origens JavaScript autorizadas**: `http://localhost:3000` (desenvolvimento), o endereço da web de homologação e o de produção, sem barra final nem caminho | `GOOGLE_CLIENT_ID` no backend, `NEXT_PUBLIC_GOOGLE_CLIENT_ID` na web e `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` no app |
| Android | package e SHA-1 de cada chave que assina o app | em nenhum arquivo; basta existir |
| iOS | bundle identifier | `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` no app |

Registre o SHA-1 de **todas** as chaves usadas: a de depuração (`keytool -list -v -keystore apps/mobile/android/app/debug.keystore -alias androiddebugkey -storepass android`, depois do prebuild), a do serviço de build (`eas credentials`, se usar EAS) e a de assinatura do app do Play Console.

## 3. Variáveis

Backend (`backend/.env`):

```
GOOGLE_CLIENT_ID=<client ID Web>
```

O servidor precisa alcançar `https://www.googleapis.com` para obter as chaves de assinatura.

Web (`apps/web/.env.local`, fixado no build; no Docker, `--build-arg NEXT_PUBLIC_GOOGLE_CLIENT_ID=...`):

```
NEXT_PUBLIC_API_MODE=real
NEXT_PUBLIC_GOOGLE_CLIENT_ID=<client ID Web>
```

Sem a variável, a web não oferece o Google. Um valor que não termina em `.apps.googleusercontent.com` interrompe o build. O navegador precisa alcançar `accounts.google.com`.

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

## 5. O que validar

- O build nativo compila com a biblioteca (não confirmado com o React Native 0.88).
- O botão aparece nas telas de entrada e de cadastro, com o logotipo do Google. No Perfil, quem entra por senha encontra "Entrar com Google" no app e, na web, "Conectar" em "Como você entra", que abre o formulário num diálogo.
- Vincular: com a senha certa e uma conta Google livre, o Perfil passa a dizer "Conta Google vinculada" (na web, "Conectado") e, depois de sair, "Continuar com Google" entra na mesma conta (mesmo que o e-mail do Google seja outro). Senha errada, Google já usado por outra conta e conta que já tem Google mostram a mensagem própria.
- Criar senha ([ADR-038](../architecture/ARCHITECTURE.md)): numa conta criada pelo Google, o Perfil mostra "Nova senha" e "Repita a nova senha" com o e-mail da conta (na web, ao tocar em "Criar senha"); escolhida a mesma conta Google, diz "Senha criada" e, depois de sair, o e-mail e a senha entram na mesma conta. Outra conta Google mostra a mensagem própria e nada muda.
- **Web** (Chrome, Firefox e Safari): o botão do Google aparece em português, sem fundo branco em volta no tema escuro, o pop-up abre na origem autorizada, entrar, vincular e criar senha funcionam, e sem rede a tela avisa que não foi possível carregar o Google.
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
| Na web, o botão não aparece | `NEXT_PUBLIC_GOOGLE_CLIENT_ID` não estava definido no build, ou o navegador bloqueia `accounts.google.com` |
| Na web, o botão aparece mas o Google mostra "origin_mismatch" ou erro 400 | o endereço da web não está nas origens JavaScript autorizadas do client ID Web |
| "Esta conta Google já está vinculada a outra conta" | cada conta Google serve a uma só conta; entre na outra conta ou use outra conta Google |
| "Essa não é a conta Google com que você entra" | ao criar a senha, a pessoa escolheu uma conta Google diferente da vinculada; escolha a mesma do cadastro |
