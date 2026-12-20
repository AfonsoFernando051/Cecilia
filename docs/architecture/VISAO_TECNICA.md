# Cecília — visão técnica

No modo real, a coordenação prepara e publica o repertório de um evento. Os músicos do ministério consultam a revisão publicada e podem baixar as cifras disponíveis na Biblioteca. Web e mobile compartilham essas regras, mas cada cliente controla sua navegação, sua sessão e o armazenamento no aparelho. No modo de demonstração, os provedores usam um cliente em memória com dados fictícios.

## Componentes

As setas indicam uso em execução. Uma seta que atravessa uma porta representa uma chamada ao adaptador fornecido na composição. No código, os casos de uso dependem dos contratos dessas portas.

```mermaid
flowchart LR
    subgraph Clientes
        W["Web · Next.js"]
        M["Mobile · React Native / Expo"]
        I[("IndexedDB por conta")]
        Q[("SQLite por conta")]
        W --> I
        M --> Q
    end
    subgraph Pacotes["Pacotes compartilhados"]
        A["app-core · hooks e casos de uso"]
        H["api-client · portas e adaptador HTTP"]
        S["sync · instalação e conferência de cópias"]
        D["domain · regras de negócio"]
        C["chords · ChordPro, transposição e conversão de cifras de PDF"]
        T["design-tokens · paletas e medidas"]
        A --> H
        A --> S
        A --> D
        A --> C
    end
    W --> A
    M --> A
    W --> T
    M --> T
    S -. porta OfflineStore .-> I
    S -. porta OfflineStore .-> Q
    subgraph Servidor["Backend · monólito modular NestJS"]
        API["Controllers e guards"]
        UC["Casos de uso por módulo"]
        R["Repositórios PostgreSQL"]
        API --> UC
        UC -->|portas| R
    end
    H -->|"HTTPS · /api/v1"| API
    UC --> D
    R --> DB[("PostgreSQL")]
```

Os provedores da web e do mobile escolhem os adaptadores. A web usa cookies HttpOnly na mesma origem e envia o token CSRF nas escritas autenticadas. O service worker guarda a entrada offline e os arquivos estáticos. O mobile usa token de acesso em memória e guarda o segredo de renovação no SecureStore. No Android e iOS, a persistência de repertórios em SQLite depende de `EXPO_PUBLIC_OFFLINE_DOWNLOADS=true`. [Provedor web](../../apps/web/src/providers/app-providers.tsx) · [Provedor mobile](../../apps/mobile/src/providers/mobile-providers.tsx) · [Service worker](../../apps/web/public/offline-worker.js)

O backend autentica a sessão e verifica as permissões por recurso. Cada módulo liga os controllers de `api` aos casos de uso em `application` e às implementações de portas em `infrastructure`. O PostgreSQL persiste contas, associações, permissões, eventos, músicas, vínculos com artistas, versões de cifras e revisões publicadas. As transações protegem alterações que precisam ocorrer juntas. [Composição da API](../../backend/src/app.ts) · [Composição de repertórios](../../backend/src/setlists/setlists.module.ts) · [Contrato REST](../../backend/openapi.yaml) · [Testes dos dois transportes](../../backend/test/domain-client.integration.test.ts) · [ADRs 002, 006, 007, 009 e 018](ARCHITECTURE.md)

## 1. Publicar o repertório de um evento

A coordenação pode ajustar a ordem e o tom por item antes de publicar (RF14–16, BR06–07 e BR10). O editor salva alterações locais antes do pedido de publicação. São duas operações independentes. Se a publicação falhar depois de salvar, o rascunho fica disponível para nova tentativa e os músicos continuam vendo a publicação anterior.

```mermaid
sequenceDiagram
    actor C as Coordenação
    participant E as Editor web ou mobile
    participant A as API de repertórios
    participant P as PostgreSQL
    C->>E: Confirmar publicação
    opt Há alterações locais
        E->>A: PUT do rascunho com If-Match
        A->>A: Verificar manage_setlists e momentos
        A->>P: Abrir transação e travar o repertório
        break Versão do rascunho desatualizada
            A-->>E: 412, interromper e oferecer recarga
        end
        A->>A: Conferir versões das cifras e permissão de transpor
        A->>P: Substituir itens e incrementar versão do rascunho
        A-->>E: Estado salvo e ETag
    end
    E->>A: POST de publicação com Idempotency-Key
    break Usuário sem publish_setlists no ministério
        A-->>E: 403
    end
    A->>P: Travar repertório em nova transação e consultar chave
    alt Chave nova
        A->>P: Ler rascunho persistido e última revisão
        break Rascunho vazio
            A-->>E: 400, empty-setlist
        end
        A->>P: Inserir revisão numerada e seus itens na transação
    else Chave já usada neste evento
        Note over A,P: A publicação anterior já consumiu a chave
    end
    A-->>E: 200 com estado atual e ETag
```

A revisão fixa a versão de cada cifra. O leitor recebe a última publicação e só recebe itens do rascunho se puder editá-lo. O bloqueio no banco serializa gravações concorrentes. O `If-Match` protege a gravação do rascunho, enquanto a chave de idempotência impede duplicar uma publicação ao repetir o pedido. [Hook do editor](../../packages/app-core/src/setlists/use-setlist-editor.ts) · [Adaptador HTTP](../../packages/api-client/src/http/setlists.ts) · [Controller](../../backend/src/setlists/api/setlists.controller.ts) · [Caso de uso](../../backend/src/setlists/application/setlists.ts) · [SQL](../../backend/src/setlists/infrastructure/postgres-setlists.ts) · [Regra de publicação](../../packages/domain/src/setlists/setlist-draft.ts)

**Evidência do fluxo.** [Testes HTTP de concorrência, permissões e idempotência](../../backend/test/setlists.integration.test.ts) · [Testes do editor na web](../../apps/web/src/features/setlists/setlist-section.test.tsx) · [Testes do editor no mobile](../../apps/mobile/src/features/setlists/setlist-section.test.tsx) · [ADRs 018, 025 e 036](ARCHITECTURE.md)

## 2. Baixar a revisão publicada para tocar sem rede

Quando o músico pede o download, a API monta o pacote para aquele membro. Toda cifra publicada pode ser lida e baixada; só as retiradas do catálogo ficam de fora (BR12). A cópia vale por sete dias (RF20–23 e DEM-006).

```mermaid
sequenceDiagram
    actor M as Músico
    participant C as Cliente web ou mobile
    participant A as API de pacotes offline
    participant P as PostgreSQL
    participant S as sync
    participant L as Armazenamento local da conta
    M->>C: Baixar repertório
    C->>A: GET /events/{id}/offline-manifest
    A->>P: Consultar acesso ao evento e revisão publicada
    alt Membro removido
        A-->>C: 403
        C->>L: Remover eventual cópia do evento
    else Sem revisão publicada
        A-->>C: 404, not-published
    else Revisão disponível para o membro
        A->>P: Consultar conteúdo das versões da publicação
        A->>A: Selecionar versões disponíveis e calcular SHA-256 e validade
        A-->>C: Manifesto e conteúdo por versão
        C->>S: Instalar revisão
        S->>S: Conferir presença e hash de cada conteúdo
        alt Conteúdo ausente ou hash divergente
            S-->>C: Falha de integridade antes de gravar
        else Pacote íntegro
            S->>L: Gravar cópia temporária e ativar a revisão
            alt Gravação ou ativação falhou
                S->>L: Descartar a instalação temporária
                S-->>C: Falha de armazenamento
            else Revisão instalada
                S-->>C: Sucesso com número da revisão
                C-->>M: Exibir revisão e validade
            end
        end
    end
```

Falha de rede ou de integridade preserva a cópia anterior. Ao reabrir sem rede, o cliente pode usar a identidade local e abrir uma cópia vigente. Na reconexão, a conferência também detecta a retirada de uma cifra e remove a cópia afetada. [Pacote no servidor](../../backend/src/sync/application/offline-packages.ts) · [Validade](../../packages/domain/src/offline/validity.ts) · [Download no cliente](../../packages/app-core/src/downloads/run-download.ts) · [Instalação](../../packages/sync/src/install-revision.ts) · [Conferência](../../packages/app-core/src/downloads/sync-copies.ts) · [IndexedDB](../../apps/web/src/features/downloads/indexeddb-offline-store.ts) · [SQLite](../../apps/mobile/src/providers/sqlite-offline-store.ts)

**Evidência do fluxo.** [Testes HTTP de publicação e revogação](../../backend/test/offline.integration.test.ts) · [Testes de integridade e troca atômica](../../packages/sync/src/install-revision.test.ts) · [Teste de reinício do Chromium com rede desativada](../../apps/web/e2e-real/offline-acceptance.spec.ts) · [Testes de inicialização mobile com rede simulada](../../apps/mobile/src/navigation/root-offline.test.tsx) · [ADRs 004, 015–017, 019–021 e 036](ARCHITECTURE.md)

## 3. Enviar e encontrar uma cifra no catálogo

No cadastro e em **Propor nova versão**, cada artista tem um campo com sugestões do catálogo. Uma proposta pode enviar `artists` em ordem pelo POST de versões. A resposta expõe `proposedArtists` quando há alteração. A moderação confere os nomes antes de decidir. [Contrato e testes](../development/ARTISTAS_NA_VERSAO.md) Web e mobile também podem ler um PDF com texto no próprio dispositivo e converter a cifra para ChordPro. Se houver um cabeçalho reconhecido, a importação pode preencher título e artistas quando os respectivos campos estiverem vazios. O envio grava a música, os vínculos ordenados com artistas e a primeira versão pendente em uma transação. [ADR-008](ARCHITECTURE.md#adr-008--importação-de-cifra-em-pdf) · [ADR-030](ARCHITECTURE.md#adr-030--tabela-de-artistas)

A moderação pode aprovar o próprio envio (BR22). A tela indica quando a cifra é de quem está revisando e a aprovação vale como a de qualquer outra cifra. A busca exibe artistas com ao menos uma música publicada. O resultado da busca e os artistas na tela da música levam a `/artists/{id}`, que lista as músicas publicadas daquele artista. [Regras de negócio](../product/BUSINESS_RULES.md) · [Contrato REST](../../backend/openapi.yaml)

## Cobertura do lançamento e divergências

| Tema | Situação no repositório |
| --- | --- |
| Repertório e offline | Publicação e instalação têm implementação e testes nas duas plataformas. A DEM-021 registra reabertura automatizada do Chromium com rede desativada. O aceite após encerrar o app e reiniciar em modo avião continua pendente em Android e iOS. Também falta o aceite nos demais navegadores de referência. [Backlog](../BACKLOG.md) · [Roteiro e registro de aceite](../development/OFFLINE_ACCEPTANCE.md) |
| Calendário brasileiro | O PRD aprova o calendário brasileiro. A API calcula o Calendário Romano Geral e as telas o apresentam como calculado e sem revisão editorial. A DEM-010 ainda descreve o calendário real como desconectado. A DEM-017, o controller e o teste de jornada web documentam o estágio posterior. Faltam dados próprios do Brasil e da diocese piloto, com revisão pelo Diretório. [PRD](../product/PRD.md) · [Backlog](../BACKLOG.md) · [Controller](../../backend/src/liturgy/api/liturgy.controller.ts) · [Jornada web](../../apps/web/e2e-real/calendar.spec.ts) · [ADR-023](ARCHITECTURE.md) |
| Planos | A estrutura freemium e os direitos aplicados no servidor são requisitos aprovados. O servidor responde o plano da conta em `GET /me/entitlements`: hoje todas estão no gratuito, com tudo liberado. Lançar sem cobrança foi aprovado. Preços, limites e benefícios premium específicos seguem como propostas. [Planos e direitos](../development/ENTITLEMENTS.md) · [RF24](../product/REQUIREMENTS.md) · [Decisões](../product/DECISIONS.md) · [API inicial](ARCHITECTURE.md) · [Módulos registrados](../../backend/src/app.ts) · [Cliente real](../../packages/api-client/src/http/real-client.ts) |
| Identidade visual | O PRD ainda registra verde e dourado. A decisão posterior de 07/12/2026 aprovou quatro paletas. A implementação usa Laranja quente como padrão e oferece a identidade anterior como Clássico. Web e mobile usam o ícone Cecília nos arquivos de cada plataforma. [PRD](../product/PRD.md) · [Decisões](../product/DECISIONS.md) · [Design system](../design/DESIGN_SYSTEM.md) · [Tokens](../../packages/design-tokens/src/index.ts) |
| Catálogo inicial e piloto | O ADR-036 removeu o registro de autorização por música. A aprovação editorial por si só não comprova licenciamento. Obter autorizações escritas dos primeiros autores, confirmar a reutilização dos dados da fonte litúrgica e definir o ministério e a diocese piloto são pendências de produto. [Decisões DEM-004, 005 e 007](../product/DECISIONS.md) · [Critérios de lançamento](../product/PRD.md) |
