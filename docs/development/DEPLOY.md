# Homologação na Fly.io (DEM-012)

Roteiro para quem tem a conta da Fly.io. **A homologação está no ar desde 10/12/2026**, em `cecilia-homolog.fly.dev`; as imagens são construídas pela Fly.io no deploy e pela CI. Decisão e motivos na [ADR-024](../architecture/ARCHITECTURE.md).

## O que sobe

| Peça                        | Onde                                         | Acesso                           |
| --------------------------- | -------------------------------------------- | -------------------------------- |
| Web (`cecilia-homolog`)     | [apps/web/fly.toml](../../apps/web/fly.toml) | Pública. Repassa `/api/v1` à API |
| API (`cecilia-api-homolog`) | [backend/fly.toml](../../backend/fly.toml)   | Só pela rede privada             |
| Banco                       | Managed Postgres 18 em `gru`                 | Só a API                         |

O aplicativo usa o mesmo endereço: `EXPO_PUBLIC_API_URL=https://cecilia-homolog.fly.dev/api/v1`.

## Custo, para aprovar antes

Preços lidos na documentação em 07/12/2026 ([preços](https://docs.fly.io/about/pricing), [Postgres](https://docs.fly.io/postgres)):

- Banco, plano Developer: US$ 4 por mês (256 MB, sem pooler, até 20 conexões).
- Duas máquinas `shared-cpu-1x` de 512 MB: US$ 3,69 por mês cada **nas regiões mais baratas**. O preço em `gru` não está na documentação; confira na calculadora.
- Para produção, o plano Basic do banco custa US$ 38 por mês e guarda backups por 10 dias.

## Preparação, uma vez

1. Instale o `flyctl` e rode `fly auth login`.
2. Crie os apps com os nomes dos `fly.toml`. Os nomes são globais: se algum estiver em uso, troque-o nos dois arquivos, inclusive nas URLs.

   ```sh
   fly apps create cecilia-api-homolog
   fly apps create cecilia-homolog
   ```

3. Crie o banco e ligue-o à API. O `attach` grava o segredo `DATABASE_URL`.

   ```sh
   fly mpg create --name cecilia-homolog --region gru --plan dev-256 --pg-major-version 18
   fly mpg list
   fly mpg attach <ID do cluster> -a cecilia-api-homolog
   ```

   Num plano com pooler, grave também `DIRECT_DATABASE_URL` com a conexão direta; as migrações a usam.

4. Grave os segredos da API. A chave vem de `pnpm --filter @missa/backend auth:keygen`; não a guarde no repositório.

   ```sh
   fly secrets set --stage -a cecilia-api-homolog \
     AUTH_SIGNING_KEY='<chave gerada>' \
     SMTP_URL='smtps://usuario:senha@host:465' \
     MAIL_FROM='Cecília <nao-responda@seu-dominio>'
   ```

   Esses comandos ficam no histórico do terminal, com os segredos: apague as linhas depois.

   A API não sobe sem SMTP, nem com um `SMTP_URL` que tenha usuário e não tenha senha. No usuário e na senha, troque os caracteres especiais pelo código de URL (`@` vira `%40`). No Gmail, a senha é uma senha de app, escrita sem os espaços, e não a da conta. Para a entrada com Google, acrescente `GOOGLE_CLIENT_ID` ([roteiro](GOOGLE_SIGN_IN.md)); a web recebe o mesmo valor no build, por `NEXT_PUBLIC_GOOGLE_CLIENT_ID` em [apps/web/fly.toml](../../apps/web/fly.toml). O endereço da web precisa estar nas origens JavaScript autorizadas do client ID.

   Para o preenchimento de links pela administração ([ADR-032](../architecture/ARCHITECTURE.md)), configure `YOUTUBE_API_KEY` e, juntas, `SPOTIFY_CLIENT_ID` e `SPOTIFY_CLIENT_SECRET`. São opcionais: sem elas, a seção “Preencher links” da área de administração informa que o serviço está indisponível. A cota diária do YouTube é do projeto Google da chave e é dividida com tudo que a usa; para a homologação não disputá-la com o script local, use chaves de projetos diferentes. Mudar um segredo reinicia a API.

   Para os avisos por push no Android ([ADR-044](../architecture/ARCHITECTURE.md)), grave `FCM_SERVICE_ACCOUNT` com a chave JSON da conta de serviço do projeto Firebase do app (`*firebase-adminsdk*.json`, em Configurações do projeto → Contas de serviço). O comando lê o arquivo sem mostrá-lo e o histórico guarda só o nome da variável; confira antes, com `jq -r '.type, .project_id' <arquivo>`, que a chave é `service_account` do projeto certo. Com `--stage`, a API não reinicia: o segredo vale no próximo deploy.

   ```sh
   fly secrets set --stage -a cecilia-api-homolog \
     FCM_SERVICE_ACCOUNT="$(jq -c . <caminho da chave>.json)"
   ```

   Sem ela, `GET /push/config` responde sem o Android e o app não oferece ativar os avisos. Uma chave que não é de conta de serviço impede a API de subir. Guarde o arquivo fora do repositório, legível só por você (`chmod 600`), e apague no Firebase as chaves que não usa.

   Para os avisos no navegador ([Web Push](WEB_PUSH.md)), gere um par VAPID e grave as três variáveis juntas. O `import` lê o par sem mostrá-lo nem deixá-lo no histórico. A homologação já recebeu as três variáveis em 20/12/2026. Não repita a geração nesse ambiente. O contato é `https://cecilia-homolog.fly.dev`. Com sessão autenticada, confira se `GET /api/v1/push/config` devolve `webPushPublicKey` preenchida e teste a ativação e a desativação no Perfil.

   ```sh
   { pnpm --silent --filter @missa/backend push:keygen; echo "WEB_PUSH_SUBJECT=mailto:<contato>"; } \
     | fly secrets import --stage -a cecilia-api-homolog
   ```

   Faça uma vez só: trocar o par obriga cada navegador a se inscrever de novo. A migração `1796583600000_web-push` roda no próprio deploy.

## Publicar

A rotina de homologação requer Bash, Node 22 e Fly CLI. Após a API, consulta a prontidão de cada máquina listada. Depois da web, verifica página pública, saúde da API e isolamento das métricas. [Diagnóstico sem deploy e tratamento de falhas](../production/INFRA_RELEASE_2026-12-22.md#homologação).

Publique a partir da `develop`, para validar antes da release ([GIT_FLOW.md](GIT_FLOW.md)).

```sh
bash scripts/deploy-homolog.sh
```

Depois do primeiro deploy de um ambiente, crie a sua conta e marque-a como administradora no banco ([backend](../../backend/README.md)); os demais papéis são concedidos pela aba Usuários. Publica a API primeiro. As migrações rodam antes de a versão nova entrar; se falharem, o deploy para. Se a primeira migração falhar ao criar a extensão `pg_trgm`, habilite-a no painel do banco e publique de novo.

## Conferir depois do primeiro deploy

1. `fly checks list -a cecilia-api-homolog` mostra `ready` aprovado.
2. `curl https://cecilia-homolog.fly.dev/api/v1/health/ready` responde `{"status":"ok"}`.
3. `fly ips list -a cecilia-api-homolog` não lista nenhum IP. Se listar, remova com `fly ips release`.
4. `fly status -a cecilia-api-homolog` mostra uma máquina ligada. Ela precisa ficar ligada: é ela que elimina, de hora em hora, as contas com exclusão vencida (ADR-022).
5. **Obrigatório: confira o IP de quem chama.** A API confia no cabeçalho `Fly-Client-IP`, e são duas conferências. Primeiro, que ninguém escolhe o próprio IP; este comando tenta forjá-lo:

   ```sh
   for i in 1 2 3 4 5 6; do
     curl -s -o /dev/null -w '%{http_code}\n' \
       -H 'content-type: application/json' -H "fly-client-ip: 203.0.113.$i" \
       -d '{"email":"conferencia@example.invalid","password":"senha-errada-123"}' \
       https://cecilia-homolog.fly.dev/api/v1/auth/token/login
   done
   ```

   O esperado são cinco `401` e um `429`. Se o sexto for `401`, o cabeçalho enviado pelo cliente está passando.

   Depois, que o IP real chega à API: o resultado acima também sai quando ele não chega. Em até 15 minutos, **de outra rede** (o celular no 4G, por exemplo), repita uma vez, sem o laço:

   ```sh
   curl -s -o /dev/null -w '%{http_code}\n' -H 'content-type: application/json' \
     -d '{"email":"conferencia@example.invalid","password":"senha-errada-123"}' \
     https://cecilia-homolog.fly.dev/api/v1/auth/token/login
   ```

   O esperado é `401`. Um `429` significa que a API vê o mesmo endereço para todos, e o limite de uma pessoa bloqueia as outras.

   Se qualquer das duas falhar, não abra o ambiente para ninguém e revise a ADR-024.

## Teste de restauração

O [script](../../backend/scripts/verify-restore.sh) copia o banco, restaura num banco **vazio** e compara as linhas de cada tabela. Ele precisa de `pg_dump` 18 ou mais novo (nesta máquina há a versão 17).

1. Em um terminal, `fly mpg proxy` (escolha o cluster); a conexão fica em `localhost:16380`.
2. Em outro, com um PostgreSQL 18 local e um banco vazio:

   ```sh
   SOURCE_DATABASE_URL='postgresql://fly-user:<senha>@localhost:16380/fly-db' \
   RESTORE_DATABASE_URL='postgresql://<usuário>:<senha>@127.0.0.1:5432/restauracao' \
     bash backend/scripts/verify-restore.sh
   ```

3. Apague o banco `restauracao` depois: ele tem os mesmos dados pessoais da origem.

Isso prova que os dados saem e voltam. A restauração dos backups automáticos da Fly.io não está documentada nas páginas lidas: pergunte ao suporte ou ensaie pelo painel antes da produção.

## Prazos de retenção: o que falta

| Prazo aprovado                                   | Situação nesta hospedagem                                                                                                                                                    |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backups expiram em até 30 dias                   | Basic: 10 dias. Developer: prazo não documentado                                                                                                                             |
| Registros de acesso (data, hora, IP) por 6 meses | **Não atendido.** A API não registra IP, e a Fly.io mantém os logs por 7 dias na busca do Grafana. Precisa de um registro próprio ou de exportação de logs antes da produção |

## Pendências deste ambiente

- Após o deploy da DEM-023, valide a coleta privada em 9091, importe o painel e confirme os e-mails de falha e recuperação pelo [manual de observabilidade](OBSERVABILIDADE.md). Mantenha a prontidão em `/health/ready`. A rota de alertas não controla o roteamento da Fly.
- Entrega real de e-mail, ainda não validada ([backend/README.md](../../backend/README.md)).
- Deploy automático a partir da CI: hoje é o script, rodado à mão.

## Produção

**No ar** em `https://appcecilia.com.br`. Os passos abaixo registram a criação: os apps `appcecilia` (web, [configuração](../../apps/web/fly.production.toml)) e `appcecilia-api` ([configuração](../../backend/fly.production.toml)) e um banco próprio, com o custo aceito pelo usuário. Um recurso novo que crie custo pede outro aceite.

1. Crie os dois apps e o banco `appcecilia` no plano Developer, como na preparação acima, e ligue o banco à API.
2. Grave segredos próprios. `AUTH_SIGNING_KEY` e o par VAPID são novos, nunca os da homologação. `SMTP_URL` e `MAIL_FROM` vão juntos. `GOOGLE_CLIENT_ID` é o de `NEXT_PUBLIC_GOOGLE_CLIENT_ID`. Na web, grave `INVITATION_ANDROID_SHA256`.
3. Domínio: `fly certs add appcecilia.com.br -a appcecilia` mostra os registros `A` e `AAAA` a criar no Registro.br. Faça o mesmo com `www.appcecilia.com.br`: a web o redireciona para o endereço principal, o único em que a sessão vale. Acrescente `https://appcecilia.com.br` às origens JavaScript do client ID Web do Google.
4. Dados: com a homologação parada, copie o banco dela para o de produção, ainda vazio, e compare as contagens. Contas e senhas vão junto. Apague as sessões e as inscrições de push copiadas, para a produção não avisar aparelhos da homologação.
5. Faça a [release](GIT_FLOW.md#release) e, num checkout limpo da tag, rode `bash scripts/deploy-production.sh`. Ele recusa publicar sem tag anotada da `main` com a CI verde.

### Cópia diária

Decisão e limites na [ADR-049](../architecture/ARCHITECTURE.md). O plano Developer guarda a cópia por 1 dia, aceita até 20 conexões e pausa sem uso.

1. Gere o par de chaves no computador do usuário: `age-keygen -o ~/cecilia-backup.key`. Guarde o arquivo também fora dele. Só a chave pública, que começa com `age1`, vai para a Fly.
2. Crie o app `appcecilia-backup`, o bucket privado dele com `fly storage create` e os segredos `DATABASE_URL` (com `fly mpg attach`) e `BACKUP_PUBLIC_KEY`.
3. Na raiz, publique a rotina:

   ```sh
   fly machine run . --app appcecilia-backup --dockerfile ops/backup/Dockerfile \
     --region gru --vm-size shared-cpu-1x --vm-memory 512 --schedule daily --restart no
   ```

4. Confira nos logs a linha `Cópia enviada` e teste a restauração: baixe a cópia, abra com `age --decrypt -i ~/cecilia-backup.key` e restaure com `pg_restore` 18 num banco vazio.

A mesma imagem tem o `verify-restore.sh`, que copia um banco para outro vazio e compara o conteúdo. Ele serve para levar os dados da homologação: o `pg_dump` precisa ser 18.

Para voltar atrás, siga o [processo de release](../production/RELEASE_PROCESS.md).

## Links de convite no app instalado

Os convites usam `https://<host>/invite#code=…`. Se a abertura nativa não estiver associada,
a mesma página funciona na web, incluindo cadastro e entrada com Google quando configurado.

- No build do app, defina `EXPO_PUBLIC_INVITATION_ORIGIN` com a origem HTTPS da web.
  Quando o app e a API usam o mesmo host da web, vale a origem de `EXPO_PUBLIC_API_URL`.
- No runtime do Next, defina `INVITATION_IOS_TEAM_ID` com o Team ID da Apple e
  `INVITATION_ANDROID_SHA256` com os fingerprints SHA-256 dos certificados que assinam
  os apps instalados, separados por vírgulas. Com distribuição pelo Google Play, use
  a chave de assinatura do app indicada pela loja.
- As rotas `/.well-known/apple-app-site-association` e `/.well-known/assetlinks.json`
  devem responder no mesmo host, por HTTPS e sem redirecionamento. Gere um novo build
  nativo e teste o toque no link com o app instalado e desinstalado, e também com o app
  em segundo plano depois de `adb shell am kill br.com.cecilia`, que encerra o processo
  como o Android faz (DEM-082).

O Instagram recebe o link por colagem no Direct. WhatsApp e Telegram abrem a seleção de
conversas com o convite preenchido para a pessoa escolher onde enviar.

## Build do app Android

O build é local, sem o EAS (ADR-044): `expo prebuild` gera `apps/mobile/android/`, que fica fora do git, e o Gradle compila.

- Copie o `google-services.json` do app Android `br.com.cecilia`, no projeto Firebase, para `apps/mobile/google-services.json`. Ele fica fora do git, porque o repositório é público (DEM-081). Sem ele o `prebuild` falha; o `expo export` da CI não precisa dele.
- A chave da conta de serviço do Firebase (`*firebase-adminsdk*.json`) é segredo do servidor e também fica fora do git. Ela vai para a Fly como `FCM_SERVICE_ACCOUNT`.
- Depois de mudar o `app.json` (pacote, ícone, `googleServicesFile`), gere a pasta de novo com `npx expo prebuild --platform android --clean`. Ela é apagada e recriada; não edite nada dentro dela à mão.
- Em `apps/mobile/android`, com `ANDROID_HOME` apontando para o SDK: `./gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a`.
