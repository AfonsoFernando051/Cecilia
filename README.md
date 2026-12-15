# Cecília
Monorepo com os apps web e mobile e o backend em NestJS e PostgreSQL. Os apps têm dois modos: a demonstração, com a jornada principal navegável e dados fictícios em memória, e o modo real, em que os dados vêm da API; só os planos ainda não.

## Comece aqui

[Índice da documentação](docs/README.md) · [Guia para músicos e coordenação](docs/product/GUIA_DE_USO.md) · [Diagnóstico local](docs/development/OPERACAO_LOCAL.md) · [Observabilidade e alertas](docs/development/OBSERVABILIDADE.md) · [Mapa de manutenção e testes](docs/development/MANUTENCAO.md)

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
- [Branches e releases](docs/development/GIT_FLOW.md): trabalhe a partir da `develop`; a `main` guarda o que foi lançado
- [Plano da etapa E1](docs/development/E1_PLAN.md)
- [Instruções Claude Code](CLAUDE.md)
- [Prompt inicial](docs/development/CLAUDE_KICKOFF.md)

## Executar os apps

Use Node 22.12.0 ou superior e Corepack habilitado. O [manifesto](package.json) fixa o pnpm 12.23.0. Na raiz, execute

```sh
pnpm install --frozen-lockfile
pnpm dev:web
```

Abra `http://localhost:3000` na web e entre com uma conta de demonstração. Para o app, rode `pnpm dev:mobile` e abra no Expo Go ou em um emulador.

## Modos dos aplicativos

| Modo | Identidade, ministérios e eventos | Catálogo, repertórios, moderação, calendário, downloads e planos |
|---|---|---|
| `demo` (padrão) | Simulados: contas de demonstração, qualquer senha; somem ao recarregar | Fictícios, em memória |
| `real` | Backend: cadastro, login, sessão, recuperação de senha, ministérios (membros, papéis e convites) e eventos com locais; também a entrada com Google na web e no app, e o vínculo a uma conta existente, se configurada | Biblioteca, cifras, playlists, repertórios, compartilhamento por link, sugestões por momento e modo músico (lendo do servidor) vêm da API. Moderação, para contas de moderação, e Usuários, para quem administra a plataforma, também. Downloads valem na web (cópias no IndexedDB) e, no mobile, com `EXPO_PUBLIC_OFFLINE_DOWNLOADS`. O calendário litúrgico vem da API, calculado e ainda não revisado, e as telas dizem isso. Os planos ainda não: somem da navegação (DEM-010, [ADR-013](docs/architecture/ARCHITECTURE.md)) |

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
Licenciamento do catálogo público e offline; fonte litúrgica e região inicial; preços, limites, titular e momento de ativação da cobrança; identidade visual detalhada; versões de dependências e hospedagem. Decisões operacionais nestes documentos são propostas, não aprovações do usuário.

## Enriquecer a Biblioteca publicada

Rode os comandos a partir da raiz, em Linux com Node 22, pnpm e `flock`. Em `backend/.env`, configure a conexão do **banco local de desenvolvimento**, `YOUTUBE_API_KEY`, `SPOTIFY_CLIENT_ID` e `SPOTIFY_CLIENT_SECRET`. O script lê os segredos do ambiente. Aplique em produção somente mediante autorização específica. A rotina fornecida aceita uma conexão de desenvolvimento em loopback.

1. **Selecionar a amostra.** O comando abaixo seleciona até 20 músicas publicadas com versão publicada e imprime o caminho de `classificacao.csv`. O nome identifica o lote. Reutilizá-lo recupera a mesma seleção. Um nome novo exclui as músicas dos lotes anteriores no mesmo banco.

   ```sh
   pnpm --filter @missa/backend catalog:enrich prepare piloto 20
   ```

   Para o catálogo inteiro, liste antes os canais oficiais com `catalog:enrich channels LOTE`: uma busca por intérprete no lugar de uma por música, e cada página de 50 vídeos custa 1 unidade de cota. Antes de buscar, o comando consulta `@nome` e `@nomeoficial`, que não gastam busca. O `propose` passa a usar esses vídeos e só gasta busca por música no que sobrar. Só são listados intérpretes com 3 músicas ou mais, e só vale o canal com ao menos mil inscritos e rótulo de música no YouTube (ou, sem o rótulo, com 3 músicas do artista no catálogo), para descartar homônimos e canais de fãs. O Spotify limita o app por dia (cerca de 700 buscas em 09/12/2026) e informa quando liberar; o `propose` começa pelas músicas já confirmadas no canal.

2. **Classificar e propor.** O assistente de código faz a classificação em lotes, consultando título, crédito e letra da versão publicada. Preencha no CSV as categorias e os momentos com os rótulos da interface, separando valores múltiplos com `|`. Use `alta`, `média` ou `baixa` e descreva o motivo com suas palavras. A categoria Missa exige evidência de uso litúrgico e ao menos um momento. Reserve os casos inconclusivos para revisão com confiança baixa. O CSV contém apenas metadados.

   ```sh
   pnpm --filter @missa/backend catalog:enrich propose piloto
   ```

   Revise `propostas.csv` no caminho impresso. O resumo discrimina por serviço os links encontrados (`found`), buscas sem correspondência segura (`missing`), pendências (`pending`) e campos já preenchidos (`existing`). Na coluna motivo constam a decisão editorial e a situação de cada busca. Para revisar em uma planilha, importe como CSV UTF-8, delimitador vírgula e colunas de texto.

3. **Retomar buscas.** Repita `propose piloto` quando as credenciais estiverem disponíveis, a cota diária liberar ou vencer o `Retry-After`. O diário SQLite privado em `backend/.catalog-enrichment/` guarda as respostas dos dois serviços, inclusive as vazias, e cada `propose` escolhe os links a partir delas: uma mudança na regra de correspondência não gasta busca nova. Não são buscadas as músicas cujo crédito nunca poderia ser aceito: autor desconhecido ou tradicional e, no YouTube, mais de um nome. O link só é aceito quando título e intérprete conferem, ignorando acentos, caixa, “ao vivo” e “feat.”; “Pe.” vale como “Padre” e “scj” é ignorado. No YouTube o vídeo também precisa ser público, tocar no Brasil e durar de 1 a 15 minutos, o que descarta trechos, Shorts e álbuns inteiros. Valem o canal do próprio artista, inclusive no formato “Música | álbum | artista”, e os canais Paulinas-COMEP e Música Canção Nova quando o título traz artista e música. Mantenha essa pasta durante toda a operação. A rotina reserva até 100 buscas do YouTube por dia no fuso do Pacífico e respeita a recusa de cota do provedor. Uma consulta interrompida após o envio fica sinalizada para conferência manual. Uma nova proposta incorpora os resultados disponíveis e substitui `propostas.csv`; guarde a revisão aprovada em outro arquivo.

4. **Aplicar após aprovação.** Salve as linhas aprovadas em `aprovado.csv` com o mesmo cabeçalho. Configure no ambiente `CATALOG_MODERATOR_EMAIL` com o e-mail da conta de moderação que assina a auditoria (ou `CATALOG_MODERATOR_TOKEN` com um token de acesso vigente) e instale `pg_dump` e `pg_restore` compatíveis com o servidor. Passe o caminho absoluto da cópia aprovada.

   ```sh
   pnpm --filter @missa/backend catalog:enrich apply piloto /caminho/do/aprovado.csv
   ```

   Antes da primeira gravação de cada execução, o comando gera um backup completo no diretório privado do lote e verifica sua leitura com `pg_restore`. Cada música é atualizada em uma transação com a auditoria da moderação. Uma versão alterada ou conflito com a edição atual fica para revisão. Linha de confiança baixa grava só os links, nunca categoria ou momento. O relatório por ID é salvo em `aplicacao.json`. Se o processo cair ou o token vencer, repita o comando com a mesma cópia aprovada. Linhas já aplicadas dispensam nova gravação.

5. **Retomar por vários dias.** As cotas obrigam a repetir o processo. Um comando faz canais, propostas e gravação de um lote até onde o dia permite:

   ```sh
   CATALOG_MODERATOR_EMAIL=moderacao@exemplo.com pnpm --filter @missa/backend catalog:daily geral
   ```

   Ele grava sem pausa para revisão: os links aceitos pela regra e, das linhas de `classificacao.csv`, as de confiança alta ou média. A cota de buscas do YouTube volta à meia-noite do Pacífico; o Spotify informa quando volta.

Após o aceite do piloto, use um novo nome em `prepare`, por exemplo `lote-002 100`, e repita o fluxo. Os arquivos de trabalho e os backups ficam fora do Git.
