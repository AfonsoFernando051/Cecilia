# Backend de Cecília

API REST em NestJS, TypeScript, Node.js 22 e PostgreSQL. Cobre contas e sessões, ministérios, membros, papéis, convites, eventos, catálogo de cifras, moderação, repertórios, compartilhamento, playlists, o pacote offline, sugestões por momento e calendário litúrgico calculado, e o plano e os direitos de cada conta, sem cobrança. O [contrato OpenAPI](openapi.yaml) descreve as rotas entregues.

| Método | Rota | O que faz |
|---|---|---|
| GET | `/api/v1/health` | Vida: o processo HTTP responde |
| GET | `/api/v1/health/operations` | Estado agregado dos alertas locais, 200 ou 503. Não substitui a prontidão |
| GET | `/api/v1/health/ready` | Prontidão: o banco responde; senão, 503 |
| POST | `/api/v1/auth/cookie/signup`, `/api/v1/auth/cookie/login`, `/api/v1/auth/cookie/refresh`, `/api/v1/auth/cookie/logout` | Sessão da web, em cookies |
| POST | `/api/v1/auth/token/signup`, `/api/v1/auth/token/login`, `/api/v1/auth/token/refresh`, `/api/v1/auth/token/logout` | Sessão do aplicativo, com os segredos no corpo |
| POST | `/api/v1/auth/token/google` e `/api/v1/auth/cookie/google` | Entrada com Google, no app e na web; cria a conta no primeiro acesso |
| POST | `/api/v1/auth/password-reset` e `/api/v1/auth/password-reset/confirm` | Pede o link por e-mail e troca a senha |
| GET | `/api/v1/me` | A conta da sessão |
| GET | `/api/v1/me/sign-in-methods` | Com o que a conta entra (senha, Google) |
| POST | `/api/v1/me/google` | Vincula uma conta Google à conta, com a senha e o token do Google |
| POST | `/api/v1/me/password` | Cria a primeira senha com confirmação da conta Google vinculada |
| POST | `/api/v1/me/deletion` | Solicita exclusão, suspende vínculos e revoga sessões |
| GET | `/api/v1/me/entitlements` | Plano e direitos da conta. Hoje toda conta está no gratuito, com todos os direitos liberados e sem cobrança (BR47, ADR-046) |
| GET | `/api/v1/ministries` | Lista os ministérios com associação ativa da conta |
| PUT | `/api/v1/me/personal-space` | Cria o espaço pessoal da conta ou devolve o que já existe |
| POST | `/api/v1/ministries` | Cria o ministério e concede a Coordenação ao criador |
| GET | `/api/v1/ministries/{ministryId}` | Membros, papéis e, para quem gerencia membros, convites |
| PATCH | `/api/v1/ministries/{ministryId}/members/{memberId}` | Troca o papel ou remove um membro |
| PUT | `/api/v1/ministries/{ministryId}/roles/{roleId}/capabilities` | Define o que um papel pode fazer |
| POST | `/api/v1/ministries/{ministryId}/invitations` | Cria um link de convite, sem prazo e para várias pessoas, e devolve o código uma vez |
| POST | `/api/v1/ministries/{ministryId}/invitations/{invitationId}/revoke` | Revoga um convite que ainda vale |
| POST | `/api/v1/invitations/preview` | Mostra o ministério e o papel do convite, antes de entrar |
| POST | `/api/v1/invitations/accept` | Entra no ministério com o código |
| GET, POST | `/api/v1/ministries/{ministryId}/events` | Lista e cria eventos, em uma ou mais datas (`otherDates`) |
| GET | `/api/v1/ministries/{ministryId}/locations` | Filtro `search`. Locais já usados pelo ministério, para o campo "Local"; exige gerenciar eventos |
| GET, PATCH | `/api/v1/events/{eventId}` | Consulta e edita; a edição exige `If-Match` com o ETag lido |
| POST | `/api/v1/events/{eventId}/dates` | Acrescenta uma data ao mesmo evento, com o mesmo repertório |
| POST | `/api/v1/events/{eventId}/dates` | Acrescenta datas ao evento com o mesmo repertório |
| POST | `/api/v1/events/{eventId}/transfer` | Transfere todas as datas e o repertório com `If-Match` |
| POST | `/api/v1/events/{eventId}/finish` | Finaliza a data em andamento |
| POST | `/api/v1/events/{eventId}/cancel` | Cancela de forma definitiva, só nesta data |
| GET | `/api/v1/events/{eventId}/setlist` | Rascunho, revisão publicada e permissões |
| PUT | `/api/v1/events/{eventId}/setlist/draft` | Grava o rascunho; exige `If-Match` |
| POST | `/api/v1/events/{eventId}/setlist/publish` | Publica uma revisão; exige `Idempotency-Key` |
| GET | `/api/v1/events/{eventId}/setlist/share` | Quantos links abrem o repertório publicado e se a conta pode gerar mais (BR40) |
| POST | `/api/v1/events/{eventId}/setlist/share` | Gera mais um link; exige `publish_setlists`; o código só aparece nesta resposta |
| DELETE | `/api/v1/events/{eventId}/setlist/share` | Desativa todos os links do evento; exige `publish_setlists` |
| GET | `/api/v1/shared-setlists/{code}` | O repertório que o link abre, para qualquer conta com sessão; `404 share-not-found` se não abre |
| GET | `/api/v1/events/{eventId}/setlist/pdf/{source}` | Exporta `draft` salvo ou `published` com `format=chords` (padrão) ou `lyrics` |
| GET, POST, DELETE | `/api/v1/events/{eventId}/setlist/share` | Consulta a situação, gera um link ou desativa todos |
| GET | `/api/v1/shared-setlists/{code}` | Abre a última publicação compartilhada com sessão |
| GET | `/api/v1/events/{eventId}/offline-manifest` | Revisão publicada com conteúdo e hashes SHA-256; `purpose` é aceito por compatibilidade e ignorado |
| GET, POST | `/api/v1/playlists` | Lista ou cria playlists pessoais |
| GET, PUT, DELETE | `/api/v1/playlists/{playlistId}` | Consulta, atualiza ou exclui a lista da conta |
| POST | `/api/v1/playlists/{playlistId}/songs` | Adiciona música à playlist |
| GET | `/api/v1/playlists/{playlistId}/offline-manifest` | Obtém a cópia da playlist com as versões publicadas atuais |
| GET, PUT, DELETE | `/api/v1/me/song-notes` e `/api/v1/me/song-notes/{songId}` | Lembretes particulares por música, só da própria conta |
| GET, POST | `/api/v1/moment-templates` | Lista ou cria templates de momentos da conta; `scope=public` lista os de todos |
| PUT, DELETE | `/api/v1/moment-templates/{templateId}` | Atualiza ou exclui um template da conta |
| POST, DELETE | `/api/v1/moment-templates/{templateId}/submission` | Envia o template à moderação ou cancela o envio |
| DELETE | `/api/v1/moment-templates/{templateId}/publication` | Para de compartilhar |
| GET | `/api/v1/liturgy/days/{date}` e `/api/v1/liturgy/months/{month}` | Calendário do Brasil calculado, não revisado |
| GET | `/api/v1/liturgy/suggestions` | Parâmetros `date` e `moment`. Sugestões por momento e tempo litúrgico da data |
| GET | `/api/v1/songs` | Busca no catálogo publicado por trecho, artista (`artistId`), momento, tempo litúrgico e categoria |
| GET | `/api/v1/artists`, `/api/v1/artists/{artistId}` | Artistas com música publicada, achados pelo nome, com a contagem de músicas; um artista |
| POST | `/api/v1/songs/submissions` | Envia uma música nova para moderação |
| GET | `/api/v1/songs/{songId}` | Música e versão em uso |
| GET | `/api/v1/songs/{songId}/versions/{versionId}` | Lê uma versão |
| POST | `/api/v1/songs/{songId}/versions` | Propõe outra versão |
| POST | `/api/v1/songs/{songId}/reports` | Denuncia uma música publicada |
| GET | `/api/v1/moderation/queue` e `/api/v1/moderation/songs/{songId}` | Fila e caso de moderação |
| GET | `/api/v1/moderation/moment-templates` | Templates em análise, os de todos e as decisões sobre eles |
| POST | `/api/v1/moderation/moment-templates/submissions/{submissionId}/review` e `/api/v1/moderation/moment-templates/{submissionId}/take-down` | Aprova, recusa ou retira um template |
| POST | `/api/v1/moderation/submissions/{versionId}/decision` | Aprova ou recusa a versão (ADR-036) |
| POST | `/api/v1/moderation/songs/{songId}/take-down` e `/api/v1/moderation/songs/{songId}/dismiss-reports` | Retira a música ou arquiva denúncias |
| PUT | `/api/v1/moderation/songs/{songId}/links` e `/api/v1/moderation/songs/{songId}/tags` | Atualiza links ou marcações no caso de moderação |
| GET, POST | `/api/v1/admin/catalog/link-fill` | Consulta ou solicita preenchimento de links |
| POST | `/api/v1/admin/users/search` | Busca contas por nome ou e-mail (só administradores da plataforma) |
| PUT | `/api/v1/admin/users/{userId}/roles/{role}` | Concede ou retira `admin` ou `moderator` |

Administradores da plataforma concedem e retiram os dois papéis pelo app (BR24, ADR-031). O **primeiro** administrador de um ambiente não tem quem o conceda e é marcado no banco por quem opera o servidor, depois de a pessoa criar a conta:

```sql
UPDATE users SET is_admin = true WHERE email = 'pessoa@exemplo.invalid';
```

Só quem tem o papel de moderação pode decidir sobre uma submissão, inclusive a própria (BR22). A aprovação deixou de exigir registro de autorização por música (ADR-036).

As mudanças de membros e convites exigem a capacidade `manage_members` e entram em fila por ministério, para que duas ações simultâneas não deixem o ministério sem administrador nem readmitam, por um link antigo, quem acabou de ser removido.

## Registro de requisições

Cada requisição recebe um UUID do servidor em `X-Support-Id` e gera uma linha JSON na saída padrão com nível, método, padrão da rota, status e duração. O registro não contém URL recebida, parâmetros, cabeçalhos, corpo, tokens, códigos de convite ou conteúdo musical.

O campo `requestId` do log é o código de suporte. `X-Request-Id` continua aceitando o identificador do chamador por compatibilidade. A porta opcional `METRICS_PORT` atende só `GET /metrics`, fora do roteamento público. Para ativar o Loki opcional, configurar o painel e receber alertas, siga o [manual de observabilidade](../docs/development/OBSERVABILIDADE.md).

## Contas e sessões

A API mantém as próprias contas ([ADR-009](../docs/architecture/ARCHITECTURE.md)). Senhas em Argon2id; token de acesso ES256 de 15 minutos; segredo de renovação de uso único, válido por 30 dias sem uso; link de redefinição de uso único, válido por 30 minutos. Logout encerra a sessão; trocar a senha encerra todas e desfaz o vínculo com um Google acrescentado à conta; o Google que a criou fica. Rotas privadas aceitam `Authorization: Bearer <token>` ou o cookie `mm_access`; escrever com cookie exige `Origin` permitida e `X-CSRF-Token`.

O app e a web também entram com Google ([ADR-012](../docs/architecture/ARCHITECTURE.md), [ADR-029](../docs/architecture/ARCHITECTURE.md)): a API confere o token de identidade e abre a mesma sessão. A conta criada assim não tem senha até a pessoa criar uma com `POST /me/password` e confirmar a identidade Google (ADR-038), ou usar a recuperação. Um e-mail de outra conta nunca é vinculado na entrada: quem já tem conta entra pela senha e vincula o Google em `POST /me/google`, que pede a senha e o token e recusa um Google já usado por outra conta. Os vínculos ficam em `user_google_links` e saem com a eliminação da conta.

Limites por janela, guardados no banco, com resposta 429 e `Retry-After`:

| Operação | Limite |
|---|---|
| Login | 5 por conta e endereço, 50 por conta e 100 por endereço em 15 minutos; a entrada com Google conta no limite por endereço |
| Cadastro | 20 por endereço por hora |
| Pedido de recuperação | 3 por e-mail e 20 por endereço por hora |
| Confirmação de recuperação | 20 por endereço em 15 minutos |

Em IPv6, "endereço" é o bloco /64: quem tem um bloco troca de endereço à vontade.

## Execução local

A partir da raiz, com as dependências instaladas e PostgreSQL em execução:

1. Copie `backend/.env.example` para `backend/.env` e ajuste a conexão. O exemplo usa o banco `missa` e um usuário local com permissão para criar as tabelas. Use PostgreSQL 18 para reproduzir o ambiente testado.
2. Rode `pnpm --filter @missa/backend auth:keygen` e cole a linha impressa no `.env`.
3. Rode `pnpm --filter @missa/backend db:migrate` para aplicar as migrations.
4. Rode `pnpm --filter @missa/backend dev` e acesse `http://127.0.0.1:3001/api/v1/health`.

Para o processo compilado, use `pnpm --filter @missa/backend build` e `pnpm --filter @missa/backend start`. O endereço de escuta padrão é o loopback. Em um contêiner, configure `HOST=0.0.0.0` quando o serviço precisar receber conexões de fora do contêiner.

### Variáveis de ambiente

| Variável | Obrigatória | Conteúdo |
|---|---|---|
| `DATABASE_URL` | sim | Conexão PostgreSQL |
| `AUTH_ISSUER` | sim | URL que identifica esta API nos tokens (HTTPS; HTTP só em localhost) |
| `AUTH_AUDIENCE` | sim | Público dos tokens, como `missa-apps` |
| `AUTH_SIGNING_KEY` | sim, segredo | JWK privada ES256 em uma linha (`auth:keygen`) |
| `WEB_ORIGINS` | sim | Origens da web autorizadas, separadas por vírgula |
| `PASSWORD_RESET_URL` | sim | Página `/reset-password` da web; o link leva o token no fragmento |
| `SMTP_URL` e `MAIL_FROM` | uma das duas formas | `smtps://usuario:senha@host:465` ou `smtp://host:587` (STARTTLS obrigatório fora de localhost) e remetente |
| `MAIL_OUTBOX_DIR` | uma das duas formas | Só desenvolvimento: cada e-mail vira um arquivo JSON, com o link. Recusada com `NODE_ENV=production` |
| `GOOGLE_CLIENT_ID` | não | Client ID Web do Google, para a entrada com Google no app ([configuração](../docs/development/GOOGLE_SIGN_IN.md)). Sem ele, a rota responde 503 |
| `FCM_SERVICE_ACCOUNT` | não | Segredo. Chave JSON da conta de serviço do Firebase, numa linha, para os avisos por push no Android (ADR-044). Sem ela, `GET /push/config` responde sem o Android e a inscrição de aparelho responde 503 |
| `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY`, `WEB_PUSH_SUBJECT` | não | Avisos por push no navegador (ADR-044): o par VAPID (`push:keygen`) e o contato do servidor, `mailto:` ou `https:`. A chave privada é segredo. Os três juntos e com um par coerente, ou o servidor não sobe; sem nenhum, `GET /push/config` responde `webPushPublicKey: null` e a inscrição de navegador responde 503 |
| `YOUTUBE_API_KEY` | não | Chave da API do YouTube Data, para o preenchimento de links pedido pela administração (ADR-032). Sem ela, o YouTube fica indisponível |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | não | Credenciais do app no Spotify (fluxo client credentials). Só valem as duas juntas; com uma só o servidor não sobe. Sem elas, o Spotify fica indisponível |
| `USAGE_EXCLUDED_EMAILS` | não | E-mails das contas de teste, separados por vírgula, que não contam no relatório de uso (BR57). Quem administra ou modera já fica fora |
| `TRUSTED_PROXIES` | não | Proxies cujo `X-Forwarded-For` é aceito (formato `trust proxy` do Express) |
| `CLIENT_IP_HEADER` | não | Cabeçalho da plataforma com o IP de quem chamou, como `fly-client-ip` (ver abaixo) |
| `HOST`, `PORT` | não | Padrão `127.0.0.1:3001` |

Com `NODE_ENV=production`, as origens e o link precisam ser HTTPS. Os cookies são `Secure` quando todas as origens são HTTPS. Configuração ausente ou inválida impede a inicialização, informando só o nome da variável. A chave de assinatura não deve ir para o repositório; trocá-la invalida os tokens de acesso em uso, que os apps renovam em seguida.

### Proxy e limite de tentativas

Web e API precisam estar na mesma origem. No desenvolvimento, a reescrita do Next faz isso, mas ela não informa o IP de quem chamou: todos os usuários da web contam como um só endereço. Em um ambiente publicado, coloque um proxy na frente que envie `/api/v1` direto ao backend, escreva `X-Forwarded-For` e esteja em `TRUSTED_PROXIES`. Não confie em um proxy que repasse o cabeçalho recebido do cliente.

Na homologação ([ADR-024](../docs/architecture/ARCHITECTURE.md), [roteiro](../docs/development/DEPLOY.md)) a plataforma informa o IP num cabeçalho próprio, indicado por `CLIENT_IP_HEADER`. Defina-o somente se a API não puder ser alcançada sem passar por um proxy que sobrescreve esse cabeçalho; senão, quem chama escolhe o próprio IP.

### Validar a entrega real de e-mail

Os testes usam a caixa local e um servidor SMTP de mentira. Para validar a entrega de verdade, ainda pendente:

1. Contrate ou configure um servidor SMTP e um domínio remetente com SPF, DKIM e DMARC.
2. Defina `SMTP_URL` (com TLS), `MAIL_FROM` e `PASSWORD_RESET_URL` com o endereço publicado da web.
3. Peça a recuperação para uma caixa real e confira entrega, pasta de spam, remetente e o link em computador e celular.
4. Conclua a troca de senha e confira que as sessões antigas caíram.

Falhas de envio aparecem no log como `Password reset delivery failed`, sem endereço nem link; não há nova tentativa automática.

### Remoção da coluna `community` (DEM-032)

A migração `1796475600000_drop-ministry-community` para se algum ministério ainda tiver o valor antigo, para nada se perder. Nesse caso, exporte e esvazie, depois migre de novo. O arquivo tem dados do ambiente: guarde-o fora do repositório.

O `&&` impede que a coluna seja esvaziada se a exportação falhar. Confira o arquivo antes de migrar.

```sh
psql "$DATABASE_URL" -c "\copy (SELECT id, name, community FROM ministries WHERE community <> '') TO 'comunidades.csv' WITH (FORMAT csv, HEADER)" &&
psql "$DATABASE_URL" -c "UPDATE ministries SET community = ''"
```

### Contas do provedor de identidade anterior

Contas criadas pela validação de tokens externos continuam no banco, com seus ministérios e papéis, mas não têm senha. Não há vínculo automático. Depois de confirmar por outro meio que a pessoa controla o e-mail, quem administra o ambiente executa:

```sql
INSERT INTO user_credentials (user_id, email)
SELECT id, lower(email) FROM users WHERE id = '<id da conta>';
```

A pessoa então define a senha em "Esqueci a senha". Se o mesmo e-mail já tiver outra conta, o comando falha pela unicidade e o caso precisa ser resolvido à mão.

## Testes de integração

Use `TEST_DATABASE_URL` com um banco de teste e um usuário com acesso para criar e remover schemas. Cada arquivo de teste usa um schema descartável, uma chave de assinatura própria e a caixa de e-mail local.

As migrações instalam a extensão `pg_trgm`, usada na busca; o usuário que migra precisa do privilégio `CREATE` no banco.

Para criar um banco local de teste no Ubuntu:

```sh
sudo -u postgres psql -c "CREATE USER missa WITH PASSWORD 'missa';"
sudo -u postgres createdb -O missa missa_test
```

```sh
TEST_DATABASE_URL='postgresql://missa:missa@127.0.0.1:5432/missa_test' \
  pnpm --filter @missa/backend test:integration
```

`pnpm --filter @missa/backend test:restore` testa o script de restauração de backup num PostgreSQL descartável que ele mesmo cria; precisa dos binários do servidor (`initdb`).

`test:integration` roda todos os testes do backend. Sem banco, `pnpm --filter @missa/backend test` roda só os que não precisam dele: os casos de uso com portas falsas e as unidades de `test/` fora dos `*.integration.test.ts`. É esse que entra no `pnpm verify`.

A jornada de conta no navegador, com backend e web no modo real, também usa esse banco:

```sh
TEST_DATABASE_URL='postgresql://missa:missa@127.0.0.1:5432/missa_test' pnpm test:e2e:real
```

O servidor descartável dos testes repassa `GOOGLE_CLIENT_ID` à API quando a variável está definida no ambiente.
