# Cecília
Monorepo com os apps web e mobile e o backend em NestJS e PostgreSQL. Os apps têm dois modos: a demonstração, com a jornada principal navegável e dados fictícios em memória, e o modo real, em que os dados vêm da API; só os planos ainda não.

## Comece aqui
- [PRD](docs/product/PRD.md)
- [Requisitos funcionais e não funcionais](docs/product/REQUIREMENTS.md)
- [Regras de negócio](docs/product/BUSINESS_RULES.md)
- [Arquitetura](docs/architecture/ARCHITECTURE.md)
- [Modelo de dados](docs/architecture/DATA_MODEL.md)
- [Decisões de produto](docs/product/DECISIONS.md)
- [Backend e execução local](backend/README.md)
- [Design system e fluxos](docs/design/DESIGN_SYSTEM.md)
- [Roadmap](docs/development/ROADMAP.md)
- [Backlog de demandas](docs/BACKLOG.md)
- [Padrões de engenharia](docs/development/ENGINEERING_STANDARDS.md)
- [Plano da etapa E1](docs/development/E1_PLAN.md)
- [Instruções Claude Code](CLAUDE.md)
- [Prompt inicial](docs/development/CLAUDE_KICKOFF.md)

## Executar os apps

Com Node 22 e Corepack habilitado:

```sh
pnpm install --frozen-lockfile
pnpm dev:web
```

Abra `http://localhost:3000` na web e entre com uma conta de demonstração. Para o app, rode `pnpm dev:mobile` e abra no Expo Go ou em um emulador.

## Modos dos aplicativos

| Modo | Identidade, ministérios e eventos | Catálogo, repertórios, moderação, calendário, downloads e planos |
|---|---|---|
| `demo` (padrão) | Simulados: contas de demonstração, qualquer senha; somem ao recarregar | Fictícios, em memória |
| `real` | Backend: cadastro, login, sessão, recuperação de senha, ministérios (membros, papéis e convites) e eventos com locais; também a entrada com Google na web e no app, e o vínculo a uma conta existente, se configurada | Biblioteca, cifras, repertórios, sugestões por momento e modo músico (lendo do servidor) vêm da API. Moderação, para contas de moderação, também. Downloads valem na web (cópias no IndexedDB) e, no mobile, com `EXPO_PUBLIC_OFFLINE_DOWNLOADS`. O calendário litúrgico vem da API, calculado e ainda não revisado, e as telas dizem isso. Os planos ainda não: somem da navegação (DEM-010, [ADR-013](docs/architecture/ARCHITECTURE.md)) |

Uma sessão real nunca vê dados fictícios, e o modo real não recorre à demonstração quando falta configuração.

### Modo real

1. Configure e suba o backend ([backend/README.md](backend/README.md)), com `WEB_ORIGINS=http://localhost:3000` e `PASSWORD_RESET_URL=http://localhost:3000/reset-password`.
2. **Web:** copie `apps/web/.env.example` para `apps/web/.env.local` e rode `pnpm dev:web`. As duas variáveis valem no build: `NEXT_PUBLIC_API_MODE=real` e `API_PROXY_TARGET` (endereço do backend). Sem o segundo, o build falha.
3. **Mobile:** copie `apps/mobile/.env.example` para `apps/mobile/.env` e rode `pnpm dev:mobile`. `EXPO_PUBLIC_API_URL` é o endereço da API visto pelo aparelho, como `http://192.168.0.10:3001/api/v1` (o backend precisa de `HOST=0.0.0.0` para aceitar a rede local). Sem a variável, o app mostra "Configuração incompleta". O build de publicação é recusado sem `EXPO_PUBLIC_API_MODE=real`, para a demonstração não ser publicada por engano, e nele a API precisa ser HTTPS. Para homologar downloads no Android e iOS, defina `EXPO_PUBLIC_OFFLINE_DOWNLOADS=true` no bundle real. Baixe um repertório com conexão antes de testar a reabertura sem rede.
4. **Entrar com Google na web e no app (opcional):** pede credenciais OAuth (e, no app, um development build); ver [GOOGLE_SIGN_IN.md](docs/development/GOOGLE_SIGN_IN.md).

O link de recuperação abre a página web, também quando o pedido foi feito no app. Com `localhost` no link, ele só abre no próprio computador.

`pnpm verify` verifica a formatação, os limites entre pacotes, lint, tipos, testes e builds. Após o build web, instale o Chromium com `pnpm --filter @missa/web exec playwright install chromium` e rode `pnpm test:e2e` para testar a prévia no navegador. Para repetir em outro navegador, instale-o (`playwright install firefox`) e rode em `apps/web` `pnpm exec playwright test --browser=firefox`, somando `-c playwright.real.config.ts` para o modo real.

Os testes de integração precisam de um PostgreSQL de teste em `TEST_DATABASE_URL` e não entram no `pnpm verify`: `pnpm --filter @missa/backend test:integration` (API e banco), `pnpm test:e2e:real` (web no navegador contra a API) e `pnpm test:integration:mobile` (app mobile contra a API, sem aparelho nem emulador). Este último não substitui o teste no aparelho: SQLite, cofre de senhas, rede e Google são simulados.

## Estrutura

`apps/web` usa Next.js e Tailwind. `apps/mobile` usa Expo Router e React Native. As duas plataformas consomem a mesma biblioteca de cifras e os mesmos tokens. As portas de dados, os mocks, o domínio, o modelo de sincronização e a camada de aplicação compartilhada (`app-core`) ficam em `packages/`.

`backend/` é um monólito modular em NestJS e PostgreSQL. Backend e clientes seguem a Clean Architecture ([ADR-018](docs/architecture/ARCHITECTURE.md)): regras e casos de uso não dependem de framework, banco nem HTTP, e `pnpm deps:check` verifica as camadas.

## Pendências para validação
Licenciamento do catálogo público e offline; fonte litúrgica e região inicial; validade de cache offline; preços, limites, titular e momento de ativação da cobrança; identidade visual detalhada; versões de dependências e hospedagem. Decisões operacionais nestes documentos são propostas, não aprovações do usuário.
