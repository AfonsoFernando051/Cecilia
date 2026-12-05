# Backend do Missa Música

API REST em NestJS, TypeScript, Node.js 22 e PostgreSQL. Cobre identidade, ministérios, membros, papéis, convites, eventos, catálogo de cifras, moderação, repertórios, o pacote offline e sugestões por momento. O [contrato OpenAPI](openapi.yaml) descreve as rotas entregues.

| Método | Rota | O que faz |
|---|---|---|
| GET | `/api/v1/health` | Vida: o processo HTTP responde |
| GET | `/api/v1/health/ready` | Prontidão: o banco responde; senão, 503 |
| GET | `/api/v1/me` | Valida o token e cria a conta local no primeiro acesso |
| GET | `/api/v1/ministries` | Lista os ministérios com associação ativa da conta |
| POST | `/api/v1/ministries` | Cria o ministério e concede a Coordenação ao criador |
| GET | `/api/v1/ministries/{ministryId}` | Membros, papéis e, para quem gerencia membros, convites |
| PATCH | `/api/v1/ministries/{ministryId}/members/{memberId}` | Troca o papel ou remove um membro |
| PUT | `/api/v1/ministries/{ministryId}/roles/{roleId}/capabilities` | Define o que um papel pode fazer |
| POST | `/api/v1/ministries/{ministryId}/invitations` | Cria um convite de uso único e devolve o código uma vez |
| POST | `/api/v1/ministries/{ministryId}/invitations/{invitationId}/revoke` | Revoga um convite pendente |
| POST | `/api/v1/invitations/accept` | Entra no ministério com o código |
| GET, POST | `/api/v1/ministries/{ministryId}/events` | Lista e cria eventos |
| GET, PATCH | `/api/v1/events/{eventId}` | Consulta e edita; a edição exige `If-Match` com o ETag lido |
| POST | `/api/v1/events/{eventId}/cancel` | Cancela de forma definitiva |
| GET | `/api/v1/events/{eventId}/setlist` | Rascunho, revisão publicada e permissões |
| PUT | `/api/v1/events/{eventId}/setlist/draft` | Grava o rascunho; exige `If-Match` |
| POST | `/api/v1/events/{eventId}/setlist/publish` | Publica uma revisão; exige `Idempotency-Key` |
| GET | `/api/v1/events/{eventId}/offline-manifest` | Revisão publicada com conteúdo e hashes SHA-256 |
| GET | `/api/v1/liturgy/suggestions?date=&moment=` | Sugestões por momento; sem calendário litúrgico ainda |
| GET | `/api/v1/songs` | Busca no catálogo publicado por trecho, momento e tempo litúrgico |
| POST | `/api/v1/songs/submissions` | Envia uma música nova para moderação |
| GET | `/api/v1/songs/{songId}` | Música e versão em uso |
| GET, POST | `/api/v1/songs/{songId}/versions/{versionId}` e `/versions` | Lê uma versão; propõe outra |
| POST | `/api/v1/songs/{songId}/reports` | Denuncia uma música publicada |
| GET | `/api/v1/moderation/queue` e `/moderation/songs/{songId}` | Fila e caso de moderação |
| POST | `/api/v1/moderation/submissions/{versionId}/decision` | Aprova com a autorização registrada, ou recusa |
| POST | `/api/v1/moderation/songs/{songId}/take-down` e `/dismiss-reports` | Retira a música ou arquiva denúncias |

Não há rota para promover alguém a moderador. A promoção é feita no banco por quem administra o ambiente:

```sql
UPDATE users SET is_moderator = true WHERE email = 'pessoa@exemplo.invalid';
```

As mudanças de membros e convites exigem a capacidade `manage_members` e entram em fila por ministério, para que duas ações simultâneas não deixem o ministério sem administrador nem usem um código duas vezes.

## Registro de requisições

Cada requisição recebe um ID, devolvido em `X-Request-Id`, e gera uma linha JSON na saída padrão com nível, método, padrão da rota, status e duração. O registro não contém URL recebida, parâmetros, cabeçalhos, corpo, tokens, códigos de convite ou conteúdo musical.

## Execução local

A partir da raiz, com as dependências instaladas e PostgreSQL em execução:

1. Copie `backend/.env.example` para `backend/.env` e configure a conexão com o PostgreSQL e o provedor de identidade. O exemplo de conexão usa o banco `missa` e um usuário local com permissão para criar as tabelas. Use PostgreSQL 18 para reproduzir o ambiente testado.
2. Rode `pnpm --filter @missa/backend db:migrate` para aplicar as migrations.
3. Rode `pnpm --filter @missa/backend dev` e acesse `http://127.0.0.1:3001/api/v1/health`.

Para o processo compilado, use `pnpm --filter @missa/backend build` e `pnpm --filter @missa/backend start`. O endereço de escuta padrão é o loopback. Em um contêiner, configure `HOST=0.0.0.0` quando o serviço precisar receber conexões de fora do contêiner.

As rotas privadas usam `Authorization: Bearer <access_token>`. Configure o emissor, a audiência e o endereço JWKS do provedor. Para Supabase, use uma chave de assinatura assimétrica ES256 ou RS256 e o token de acesso de uma conta com e-mail. A criação de sessão acontece no provedor. Web e mobile ainda usam o adaptador de dados fictícios.

## Testes de integração

Use `TEST_DATABASE_URL` com um banco de teste e um usuário com acesso para criar e remover schemas. Cada arquivo de teste usa um schema descartável e um servidor JWKS local com chaves de teste.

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
