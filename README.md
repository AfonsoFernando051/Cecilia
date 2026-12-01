# Missa Música
Fundação do monorepo, prévia web e mobile do design system e primeiro recorte do backend em NestJS e PostgreSQL. Web e mobile têm a jornada principal navegável, ainda com dados fictícios em memória.

## Comece aqui
- [PRD](docs/product/PRD.md)
- [Requisitos funcionais e não funcionais](docs/product/REQUIREMENTS.md)
- [Regras de negócio](docs/product/BUSINESS_RULES.md)
- [Arquitetura](docs/architecture/ARCHITECTURE.md)
- [Modelo de dados](docs/architecture/DATA_MODEL.md)
- [Backend e execução local](backend/README.md)
- [Design system e fluxos](docs/design/DESIGN_SYSTEM.md)
- [Roadmap](docs/development/ROADMAP.md)
- [Backlog de demandas](docs/BACKLOG.md)
- [Padrões de engenharia](docs/development/ENGINEERING_STANDARDS.md)
- [Plano da etapa E1](docs/development/E1_PLAN.md)
- [Instruções Claude Code](CLAUDE.md)
- [Prompt inicial](docs/development/CLAUDE_KICKOFF.md)

## Executar a prévia

Com Node 22 e Corepack habilitado:

```sh
pnpm install --frozen-lockfile
pnpm dev:web
```

Abra `http://localhost:3000` na web e entre com uma conta de demonstração. Para o app, rode `pnpm dev:mobile` e abra no Expo Go ou em um emulador.

`pnpm verify` verifica a formatação, os limites entre pacotes, lint, tipos, testes e builds. Após o build web, instale o Chromium com `pnpm --filter @missa/web exec playwright install chromium` e rode `pnpm test:e2e` para testar a prévia no navegador.

## Estrutura

`apps/web` usa Next.js e Tailwind. `apps/mobile` usa Expo Router e React Native. As duas plataformas consomem a mesma biblioteca de cifras e os mesmos tokens. As portas de dados, os mocks, o domínio, o modelo de sincronização e a camada de aplicação compartilhada (`app-core`) ficam em `packages/`.

## Pendências para validação
Licenciamento do catálogo público e offline; fonte litúrgica e região inicial; validade de cache offline; preços, limites, titular e momento de ativação da cobrança; identidade visual detalhada; versões de dependências e hospedagem. Decisões operacionais nestes documentos são propostas, não aprovações do usuário.
