# Frente 11 · Avaliação de segurança (teste e auditoria) em 23/12/2026

Avaliação ofensiva e defensiva da `develop` após o merge dos PRs #157, #158 e #159. Complementa a [auditoria defensiva de 16/12](SECURITY_AUDIT.md) e exercita, ao vivo, parte do que ela deixou para "conferir antes de publicar". Escopo: superfície web/API em produção e revisão de código de todos os módulos do backend. Nenhuma análise de dados de terceiros; nenhuma compra, publicação ou mudança de conta além de duas contas sintéticas de teste, criadas e já agendadas para exclusão.

## Método e limites

- **Black-box ao vivo (navegador, produção).** Cabeçalhos, cookies, armazenamento, enumeração e sondagem de endpoints deslogados. As tentativas usaram e-mails inválidos (`.invalid`/`.test`): nenhum e-mail real foi disparado e nenhuma conta real foi tocada.
- **Revisão de código.** `identity`, `ministries`, `setlists`, `events`, `playlists`, `sync`, `moderation`, `catalog`, `catalog-links`, `entitlements`, `liturgy` e `notifications`.
- **IDOR autenticado ao vivo (produção).** Duas contas sintéticas (prefixo `qa-idor-`); a conta A tentou ler/alterar/apagar recursos da conta B. Contas enviadas para exclusão ao fim (período de carência do [expurgo](../../backend/src/identity/infrastructure/account-purge-schedule.ts)).
- **Dependências.** `pnpm audit --json` sobre o lockfile.
- **Limite.** A [homologação](https://cecilia-homolog.fly.dev) respondeu `500` no cadastro durante o trabalho (texto puro, sem os cabeçalhos de observabilidade do app — indício de backend indisponível atrás do proxy, não de vulnerabilidade); por isso o teste de **privilégio vertical ao vivo** não foi exercitado. A produção respondeu com o filtro de erro normal, saudável.

## Correções entregues (merged na `develop`)

| PR | Achado | Mudança |
|---|---|---|
| [#157](https://github.com/AfonsoFernando051/Cecilia/pull/157) | HSTS ausente — o Fly força HTTPS na borda, mas o header não era emitido; sobrava a janela de downgrade na primeira visita. | `Strict-Transport-Security: max-age=63072000; includeSubDomains` em [`next.config.mjs`](../../apps/web/next.config.mjs). Sem `preload` (compromisso lento de reverter). |
| [#159](https://github.com/AfonsoFernando051/Cecilia/pull/159) | COOP ausente. | `Cross-Origin-Opener-Policy: same-origin-allow-popups` — isola a janela sem romper o popup do Login com Google. |
| [#158](https://github.com/AfonsoFernando051/Cecilia/pull/158) | Enumeração de contas pelo reset de senha (`404 account_not_found` para e-mail sem conta). Era decisão deliberada de 22/12. | [`password-resets.ts`](../../backend/src/identity/application/password-resets.ts) passa a responder sempre `202`; falha de envio só é registrada em log. Reverte a decisão de 22/12. |

Pendente de alinhamento (não é segurança): o mock do modo `demo` em [`api-client`](../../packages/api-client/src/mock/modules/session.ts) ainda devolve o contrato antigo do reset.

## Evidência por área

| Área | Controle observado | Resultado |
|---|---|---|
| Cabeçalhos | CSP com nonce, sem `unsafe-inline`/`unsafe-eval` em `script-src`, sem curinga, `object-src 'none'`, `frame-ancestors`. XFO `DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy: microphone=(self)`. HSTS e COOP agora presentes (acima). `poweredByHeader` desligado. | Forte. Resta `style-src 'unsafe-inline'` (documentado: paleta e worklet). |
| Sessão web | [Cookies](../../backend/src/identity/api/session-cookies.ts) `HttpOnly`/`SameSite=strict`, escopados por path; escrita por cookie exige origem permitida **e** token anti-CSRF. Nenhum token de sessão exposto ao JS. | Forte. |
| Token de acesso | [JWT ES256](../../backend/src/identity/infrastructure/jose-access-tokens.ts): emissor, audiência, `algorithms` e `exp` (15 min) conferidos; claims validadas por esquema. | Forte; sem confusão de algoritmo. |
| Renovação | [Refresh](../../backend/src/identity/application/sessions.ts) hasheado em repouso, com rotação e **detecção de reuso** (`superseded` revoga). | Forte. |
| Senha | [Argon2id](../../backend/src/identity/infrastructure/argon2-passwords.ts) com parâmetros OWASP e hash *decoy* para conta inexistente (anti-timing). | Forte. |
| Enumeração | Login e Google respondem genérico (`invalid_credentials`). Reset agora genérico (#158). | Fechado. |
| Limite de tentativas | [AttemptLimiter](../../backend/src/identity/application/attempt-limiter.ts): por IP (100/15min), por conta (50/15min) e por conta+IP (5/15min), com reset e Google. | Confirmado em código. Black-box de 10 tentativas não disparou `429` — consistente com o limite por IP. |
| Login com Google | [Verificação](../../backend/src/identity/infrastructure/jose-google-identities.ts) com `audience`, `issuer`, `RS256` e **`email_verified: true` obrigatório**. [Contas](../../backend/src/identity/application/google-accounts.ts): um e-mail que já é de outra conta **nunca** é mesclado por aqui (`email_in_use`); o vínculo exige senha pelo Perfil. | Account takeover fechado. |
| Autorização / IDOR | Guard global ([`APP_GUARD`](../../backend/src/identity/identity.module.ts)) default-deny; só 4 rotas `@Public` (saúde + 3 de auth). Acesso por recurso: recurso → ministério → [`requireMember`/`requireCapability`](../../backend/src/ministries/application/access.ts). Playlists e sync escopados por `user.id`. | **IDOR horizontal: confirmado ausente em código e ao vivo** (A não acessa dados de B: `404`/`403`; B e A acessam os próprios). |
| Privilégio vertical | `requireCapability(..., 'manage_events'|'manage_setlists')` antes de cada escrita; moderação por `ModeratorsOnly`; `admin/*` por `AdminsOnly`. | Confirmado em código; **não exercitado ao vivo** (ver limite). |
| SQL | Repositórios `pg` com valores sempre parametrizados (`$1…`); interpolações só de listas de colunas e mapas por enum validado. | Sem injeção. |
| XSS | ChordPro é parseado para estrutura ([`parseChordPro`](../../packages/chords/src/parser.ts)) e renderizado como texto React (auto-escapado). Único `dangerouslySetInnerHTML` é conteúdo estático de primeira parte (tema + script de paleta com nonce). | Sem sink com conteúdo do usuário; CSP reforça. |
| Códigos | [Convite](../../backend/src/ministries/infrastructure/random-invitation-codes.ts) e [compartilhamento](../../backend/src/setlists/infrastructure/random-share-codes.ts): `randomBytes(24)` (192 bits), hasheados (SHA-256) em repouso. | Inadivinháveis. |
| Export | [PDF/PPTX](../../backend/src/setlists/application/setlist-export.ts) autorizado por ministério; nome do arquivo só com UUID validado + enum (sem injeção de cabeçalho); conteúdo estruturado. | Sem injeção; sem DoS não autenticado. |
| CORS / entrada | Sem `enableCors` (só mesma origem). Validação global por esquema; filtro de erro único (JSON, sem stack trace). | Adequado. |
| Segredos | Nenhum `.env` versionado (só `.env.example`); `.gitignore` cobre. Sem segredo embutido. | Limpo. |
| Dependências | `pnpm audit --json`: **0 avisos** em 1.360 dependências. | Limpo na data. |

## Pendências

- **Privilégio vertical ao vivo** — membro sem a capability tentando a ação de gestor, com duas contas no mesmo ministério. Depende da homologação de pé ou de contas adicionais em produção.
- **Homologação com `500` no cadastro** — investigar o backend/proxy de homolog (produção saudável).
- **Limpeza** — as contas `qa-idor-…` em produção estão agendadas para exclusão; forçar o expurgo se necessário.
- **Mock do modo `demo`** — alinhar ao novo contrato do reset.

## Conclusão

Nenhum achado crítico. As lacunas eram pequenas e de configuração, já corrigidas (#157, #158, #159). A arquitetura de autenticação e autorização é consistente e default-deny. Esta avaliação não substitui um pentest formal com DAST/fuzzing nem a revisão jurídica de privacidade; não atesta conformidade de loja.
