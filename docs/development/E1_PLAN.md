# Plano da etapa E1: fundação e protótipo

Status: **E1 em andamento**. Fases 0 a 5 disponíveis no repositório. O primeiro recorte da fase 6 está implementado em Next.js e Expo Router. As versões da tabela registram o planejamento de 30/11/2026. Os manifestos e o lockfile registram as versões instaladas.

## 1. Estrutura do monorepo

```
missa-musica/
├─ apps/
│  ├─ web/                    Next.js (App Router)
│  │  ├─ src/app/             rotas finas (layouts e páginas)
│  │  ├─ src/features/        uma pasta por funcionalidade (ver abaixo)
│  │  ├─ src/components/ui/   primitivos shadcn, ajustados aos tokens
│  │  ├─ src/components/      componentes compostos do produto
│  │  ├─ src/providers/       tema, React Query, composition root dos dados
│  │  └─ e2e/                 Playwright + axe
│  └─ mobile/                 Expo + Expo Router
│     ├─ src/app/             rotas finas
│     ├─ src/features/
│     ├─ src/ui/              primitivos React Native acessíveis
│     └─ src/providers/
├─ packages/
│  ├─ chords/                 parser ChordPro, AST, transposição, linhas para renderizar
│  ├─ domain/                 tipos e regras: ministério, capacidades, evento, modelo de missa,
│  │                          reducer do rascunho de repertório, revisão, tonalidade, sugestões
│  ├─ api-client/             portas de dados + query options; subpath ./mock com adaptador
│  │                          em memória e fixtures fictícias (mocks centralizados)
│  ├─ design-tokens/          tokens em TS; gera variáveis CSS (web) e tema RN (mobile)
│  └─ sync/                   máquina de estados de download e validação de manifesto (sem I/O)
├─ tooling/
│  ├─ tsconfig/               configs TypeScript base
│  └─ eslint-config/          regras compartilhadas
├─ docs/
├─ .github/workflows/ci.yml
├─ .dependency-cruiser.cjs    limites entre pacotes e ciclos
├─ pnpm-workspace.yaml        workspaces + catalog de versões
└─ turbo.json
```

Funcionalidades (`features/`), iguais nos dois apps: `auth`, `onboarding`, `dashboard`, `ministries`, `events`, `liturgy`, `catalog`, `chord-editor`, `setlists`, `suggestions`, `musician-mode`, `downloads`, `profile`, `prototype-tools`.

`tooling/` é uma adição à estrutura do README: separa configuração de ferramentas dos pacotes de produto. `backend/` e `infrastructure/` não são criados nesta etapa.

## 2. Dependências e versões

Escolha: versões estáveis mais recentes **compatíveis entre si**. Fixadas no `catalog` do pnpm para haver uma só versão de cada no monorepo.

| Área | Pacote | Versão | Justificativa |
|---|---|---|---|
| Base | Node.js | 22.23.4 (instalado) | LTS; atende Next (≥20.9) e Vitest |
| Base | pnpm (via corepack) | 12.23.0 | workspaces e catalog; fallback 11.29.0 se Expo/Metro falhar |
| Base | turbo | 2.11.13 | cache e orquestração de tarefas |
| Base | typescript | **6.0.3** | 7.0.2 é a mais recente, mas typescript-eslint 8.74 exige `<6.1.0` |
| Base | react / react-dom | **19.3.0** | versão fixada pelo Expo SDK 58; Next aceita `^19` |
| Web | next | 16.4.6 | exigido |
| Web | tailwindcss + @tailwindcss/postcss | 4.3.5 | exigido |
| Web | shadcn (CLI) | 4.23.1 | copia componentes acessíveis para o repositório |
| Web | next-themes | 0.4.6 | tema claro/escuro sem piscar na carga |
| Web | lucide-react | 1.84.0 | ícones; mesmo conjunto do mobile |
| Mobile | expo | 58.1.0 | exigido |
| Mobile | expo-router | ~58.0.33 | exigido |
| Mobile | react-native | 0.88.1 | fixado pelo SDK 58 |
| Mobile | react-native-safe-area-context / screens | ~5.11.1 / ~4.30.1 | exigidos pelo Expo Router |
| Mobile | lucide-react-native + react-native-svg | 1.84.0 / 15.16.0 | ícones iguais aos da web |
| Mobile | expo-font + Inter | via `expo install` | tipografia documentada |
| Ambos | @tanstack/react-query | 5.108.4 | estados de carregando/erro hoje; troca de mock por HTTP sem mexer em telas |
| Testes | vitest + @vitest/coverage-v8 | 5.1.2 | pacotes e web |
| Testes | jsdom, @testing-library/react, jest-dom, user-event | 31.0.1 / 16.3.3 / 8.0.0 / atual | componentes web |
| Testes | @playwright/test + @axe-core/playwright | 1.65.1 / 4.14.1 | E2E, screenshots e acessibilidade |
| Testes | jest + jest-expo + @testing-library/react-native | 30.5.2 / ~58.0.16 / 14.1.0 | mobile |
| Qualidade | eslint + typescript-eslint | 10.16.0 / 8.74.0 | lint |
| Qualidade | eslint-config-next / eslint-config-expo | 16.4.6 / 58.0.4 | regras de cada framework |
| Qualidade | dependency-cruiser | 18.9.0 | aplica a tabela de dependências e proíbe ciclos |
| Qualidade | prettier | 3.10.1 | formatação |

**Não adicionados** (evitando dependência sem necessidade):
- NativeWind: a versão estável 4.2.7 só funciona com Tailwind 3, e a v5 (que suporta Tailwind 4) ainda é RC. No mobile, `StyleSheet` com tema gerado de `design-tokens`.
- Zustand e Zod: estado de UI fica em React; validação de payload entra em E2 com a API real.
- Biblioteca de arrastar e soltar: reordenação por botões subir/descer, acessível por teclado e leitor de tela (WCAG 2.5.7). Arrastar pode vir depois.
- Dexie, expo-sqlite e expo-secure-store: persistência offline real fica para E6.

## 3. Arquitetura dos componentes

Camadas, de baixo para cima (cada uma só conhece as de baixo):

1. **Tokens** (`design-tokens`): cor, tipografia, espaçamento, raio, movimento; tema claro e escuro.
2. **Primitivos por plataforma**: Button, IconButton, Input, Textarea, Select, Dialog/Sheet, Tabs, Badge, Switch, Skeleton, Toast. Web via shadcn; mobile escrito com `accessibilityRole`, `accessibilityState` e alvos de toque ≥ 44 pt.
3. **Componentes de produto** (apresentação, recebem props): EventRow, SongRow, KeySelector, ChordSheet, SetlistEditor, LiturgicalMoment, LiturgicalColorMark, DownloadStatus, EmptyState, ErrorState, PermissionGate (só UX), MockBadge, OfflineBanner, MinistrySwitcher.
4. **Features**: hooks que juntam dados (React Query) e regras (`domain`), por exemplo `useSetlistDraft` sobre o reducer do domínio.
5. **Rotas**: só montam a feature e tratam parâmetros.

Pontos-chave:
- **ChordSheet**: `chords` entrega linhas de segmentos `{ chord?, lyric }` já transpostas. Cada plataforma renderiza o segmento como coluna (acorde acima do trecho), quebrando linha sem rolagem horizontal e sem depender de espaços. Leitor de tela recebe a linha como "acorde, trecho".
- **Transposição**: só raiz e baixo mudam; o sufixo é preservado como texto (`7M`, `m7(b5)`, `4(9)`, `°`), o que cobre a notação brasileira sem precisar interpretá-la. Grafia pela armadura da tonalidade de destino.
- **SetlistEditor**: estado em reducer puro do domínio (adicionar, remover, repetir, mover, definir tom, publicar), testável sem React e igual nas duas plataformas.
- **Estados**: todo componente de dados trata carregando, vazio, erro, sem permissão e offline.

## 4. Compartilhamento de código

| Compartilhado | Por plataforma |
|---|---|
| `chords`, `domain`, `sync` (100% puros) | primitivos de UI e componentes |
| `api-client`: portas, query options, mock e fixtures | navegação e layouts |
| `design-tokens`: valores e geradores | provedores de tema, fontes e ícones |
| Rótulos pt-BR de enums do domínio (momentos, tempos) | adaptadores de plataforma (futuro armazenamento) |

- Pacotes internos consumidos como fonte TypeScript (`exports` apontando para `src`): Next usa `transpilePackages`, Metro lê TS. Sem passo de build por pacote; Turborepo roda lint, typecheck e testes em cada um.
- Cada app tem um único **composition root** (`providers/data`) que escolhe o adaptador mock; em E2 basta trocar por HTTP.
- dependency-cruiser no CI aplica a tabela de `ENGINEERING_STANDARDS.md` e bloqueia ciclos e imports internos.

## 5. Navegação

Segmentos de URL em inglês, para combinar com o código; todo texto visível em pt-BR.

**Web (App Router)**
- `(auth)`: `/sign-in`, `/sign-up`, `/recover`.
- `/onboarding`: criar ou entrar em ministério.
- `(app)` com shell: sidebar fixa a partir de 1024 px; abaixo disso, barra superior com menu em gaveta. Seletor de ministério no topo da navegação.
  - `/` dashboard, `/events`, `/events/new`, `/events/[id]` (detalhe, repertório e sugestões), `/calendar`, `/songs`, `/songs/[id]`, `/songs/new` (editor ChordPro), `/ministries/[id]` (membros, convites, permissões), `/downloads`, `/profile`, `/plans`.
- `/play/[eventId]?item=n`: modo músico em tela cheia, sem navegação global.
- Guarda de rota no layout `(app)` usando a sessão simulada.

**Mobile (Expo Router)**
- `(auth)` stack e `onboarding`, protegidos com `Stack.Protected` pela sessão simulada.
- `(tabs)`: Início, Eventos, Músicas, Ministérios; perfil no cabeçalho. Cada aba tem stack próprio (`events/[id]`, `songs/[id]`, `songs/editor`). Calendário a partir de Início e da criação de evento; downloads a partir de perfil e do evento.
- `play/[eventId]`: modal em tela cheia, sem abas, com paisagem liberada em tablet.

Os mesmos caminhos (`/events/[id]`, `/songs/[id]`) nas duas plataformas facilitam links universais no futuro.

## 6. Plano de implementação

| Fase | Entrega | Verificação |
|---|---|---|
| 0 | `git init`, pnpm, Turborepo, tsconfig, ESLint, Prettier, dependency-cruiser, CI, scaffold dos apps | lint, typecheck, test e build verdes com pacotes vazios |
| 1 | `chords` em TDD: parser, acordes, transposição, grafia, diagnósticos | casos obrigatórios + todas as 12 tonalidades |
| 2 | `design-tokens` em TDD: tokens, teste de contraste WCAG por par texto/fundo, geradores | contraste ≥ 4,5:1 em todo par de texto |
| 3 | `domain` em TDD: capacidades, modelo de missa, reducer do repertório, revisão imutável, resolução de tom, sugestões explicáveis | testes unitários |
| 4 | `sync` em TDD: estados de download, manifesto e hash com fake | testes unitários |
| 5 | `api-client`: portas, mock com latência e injeção de erro, fixtures | testes do adaptador |
| 6 | Design system: primitivos e componentes web e mobile; página `/design-system` | testes de componente, axe, screenshots |
| ✋ | **Checkpoint visual** (recomendado): screenshots claro/escuro para aprovação | aprovação |
| 7 | Web: fluxo principal primeiro, depois as demais telas | Testing Library, Playwright da jornada, axe, 5 larguras |
| 8 | Mobile: mesma ordem | jest-expo + RNTL, `expo export` Android/iOS, emulador Android |
| 9 | Validação geral e relatório | comandos e resultados reais |
| ✋ | **Fim da E1**: parar para aprovação antes do backend | |

Ordem do fluxo principal: login simulado → seleção de ministério → dashboard → criar missa → calendário (mock) → sugestões e busca → repertório → tom por item → publicação simulada → modo músico. Depois: editor ChordPro, ministérios e permissões, downloads, perfil e planos, onboarding, moderação (opcional).

**Ferramentas do protótipo**: painel identificado, visível só no protótipo, para alternar papel (coordenador/músico), simular offline, forçar erro ou lista vazia. Serve para demonstrar e testar os estados documentados.

**Identificação de mocks**: faixa "Protótipo: dados fictícios" no shell; selo "Mock" no calendário e nas sugestões; publicação e downloads sinalizados como "simulado". Músicas com títulos e letras originais curtas, escritas para o protótipo.

## 7. Riscos, inconsistências e decisões pendentes

### Inconsistências na documentação
1. **Dourado em texto sobre fundo claro reprova contraste**: `#C9A45C` sobre `#FFFFFF` dá 2,35:1 (mínimo 4,5:1). Sobre azul-marinho passa (6,63:1). Proposta: token `accent-text` `#7D5F24` (5,94:1) para acordes e destaques no tema claro.
2. **`muted` reprova no tema escuro**: `#596579` sobre `#17263D` dá 2,58:1. Proposta: token próprio do tema escuro, calibrado pelo teste de contraste.
3. **Glória (BR08) x não inventar regras (ADR-005)**: o modelo de missa terá momentos condicionais, mas a condição virá do dado do dia (fixture), não de regra litúrgica codificada.
4. **Tom pessoal (DATA_MODEL)**: `personal_item_preferences.item_id` aponta para item de uma revisão; ao republicar, os IDs mudam e o tom pessoal se perde. Proposta para E4: chave estável do item entre revisões. No protótipo, já uso essa chave.
5. **"EventCard" (DESIGN_SYSTEM) x pedido de evitar excesso de cards**: implemento como linha de lista (`EventRow`).
6. **Tipos de evento**: RF11 cita missa e ensaio; outros tipos não definidos. Protótipo usa só esses dois.

### Riscos técnicos
- **Memória**: no momento da checagem havia ~1 GiB livre de 14 GiB. Emulador Android + Metro + Next podem não caber; talvez seja preciso fechar programas.
- **Disco**: 8,8 GB livres; dependências Expo + Next ocupam alguns GB. Sem build nativo Gradle nesta etapa (uso Expo Go).
- **Dispositivos**: há o AVD `Pixel_6_API_36`, nenhum aparelho físico conectado. iOS não roda em Linux; só com iPhone físico e Expo Go. Mobile será validado por testes, `expo export` e emulador Android, se a memória permitir.
- **Majors recentes** (pnpm 12, ESLint 10, Vitest 5, Next 16.4, Expo 58): plugins podem atrasar o suporte. Fallback: versão major anterior registrada.
- **pnpm com Metro**: links simbólicos podem confundir o Metro; fallback `node-linker=hoisted`.
- **Sem remoto Git**: o workflow de CI é criado, mas não executado no GitHub; rodo os mesmos comandos localmente.

### Decisões pendentes (com recomendação)
| # | Decisão | Recomendação |
|---|---|---|
| D1 | Estilo no mobile | `StyleSheet` + tokens (sem NativeWind) |
| D2 | Persistência no protótipo | Só memória (reinicia ao recarregar); offline real em E6 |
| D3 | Fonte serifada para títulos, referência sutil à tipografia de missal | Sim, só em títulos (ex.: Source Serif 4); Inter no resto |
| D4 | Checkpoint visual após o design system | Sim |
| D5 | Commits por fase no Git local | Sim, com Conventional Commits |
| D6 | Manter tela acesa no modo músico (`expo-keep-awake`; Wake Lock na web) | Sim, dependência pequena e útil em execução |
| D7 | Grafia em tonalidades ambíguas | F# (não Gb), Db (não C#), menores pela relativa maior |

Referências católicas sutis propostas: cor litúrgica do dia como marca fina e funcional em eventos e no calendário; filetes dourados finos como divisores; nomes dos momentos em versalete; sem ícones religiosos decorativos.
