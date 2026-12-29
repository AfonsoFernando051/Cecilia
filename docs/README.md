# Documentação do Cecília

| Quero… | Comece por aqui | Para conferir |
|---|---|---|
| Preparar uma celebração, ensaiar ou compartilhar músicas | [Guia de uso](product/GUIA_DE_USO.md) | [Regras por funcionalidade](product/BUSINESS_RULES.md) |
| Experimentar a demonstração ou conectar os apps à API | [Execução local](../README.md#executar-os-apps) | [Diagnóstico por sintoma](development/OPERACAO_LOCAL.md) |
| Configurar o servidor e as sessões | [Backend](../backend/README.md) e [Google](development/GOOGLE_SIGN_IN.md) | [Contrato HTTP](../backend/openapi.yaml) |
| Alterar uma funcionalidade | [Mapa de manutenção e testes](development/MANUTENCAO.md) | [Padrões](development/ENGINEERING_STANDARDS.md) e [CI](../.github/workflows/ci.yml) |
| Entender publicação e sincronização | [Fluxos e diagramas](architecture/VISAO_TECNICA.md) | [Modelo conceitual](architecture/DATA_MODEL.md) e [decisões técnicas](architecture/ARCHITECTURE.md) |
| Desenhar uma tela | [Design system](design/DESIGN_SYSTEM.md) | [Estudo do afinador](design/TUNER_STUDY.md) e [requisitos](product/REQUIREMENTS.md) |
| Planejar o Treino vocal | [Estúdio Vocal](vocal-studio/README.md), pesquisa e proposta | [Roadmap vocal](vocal-studio/13-roadmap.md) e [BR50](product/BUSINESS_RULES.md) |
| Planejar a montagem do repertório da missa | [Montar repertório](product/MONTAR_REPERTORIO.md), proposta em estudo | [BR09](product/BUSINESS_RULES.md) e [RF13](product/REQUIREMENTS.md) |
| Planejar partituras no app | [Partituras](product/PARTITURAS.md), estudo guardado para o futuro | [PRD](product/PRD.md) e [BR54](product/BUSINESS_RULES.md) |
| Diagnosticar falhas e receber alertas | [Observabilidade](development/OBSERVABILIDADE.md) | [Painel Grafana](../tooling/observability/cecilia-grafana.json) e [estudo de custos e limites](development/ESTUDO_OBSERVABILIDADE.md) |
| Entender planos e direitos de acesso | [Planos e direitos](development/ENTITLEMENTS.md) | [RF24](product/REQUIREMENTS.md) e [PRD](product/PRD.md) |
| Entender ou operar os avisos por notificação | [Notificações](development/NOTIFICATIONS.md) e [Web Push](development/WEB_PUSH.md) | [BR44 e BR45](product/BUSINESS_RULES.md) e [ADR-044](architecture/ARCHITECTURE.md) |
| Homologar uma versão | [Deploy](development/DEPLOY.md), [aceite offline](development/OFFLINE_ACCEPTANCE.md) e [aceite dos eventos recorrentes](development/RECURRING_EVENTS_ACCEPTANCE.md) | [Branches e releases](development/GIT_FLOW.md) |
| Divulgar o Cecília | [Marketing](product/MARKETING.md) | [BR56](product/BUSINESS_RULES.md) e [guia da Google Play](production/GOOGLE_PLAY.md) |
| Ver o que falta para o lançamento | [Roadmap](development/ROADMAP.md) e [backlog](BACKLOG.md) | [Critérios do PRD](product/PRD.md#critério-de-lançamento) |

## Como interpretar as referências

O [PRD](product/PRD.md) orienta o escopo aprovado. As [decisões de produto](product/DECISIONS.md) registram a evolução das escolhas. Uma proposta ou meta pode continuar em aberto mesmo que já exista uma tela, como ocorre com os recursos Premium do PRD.

- **RF** identifica o que uma pessoa deve conseguir fazer. **RNF** identifica qualidades verificáveis, como segurança e desempenho.
- **BR** identifica uma regra de negócio. **ADR** registra uma escolha de arquitetura e suas consequências. Confira se uma decisão posterior substituiu a anterior.
- **DEM** identifica uma demanda no backlog. Para verificar uma entrega, consulte código e testes da mesma versão.

Por exemplo, para investigar por que um link abre o repertório mas não permite editar o evento, leia RF41, BR40 e ADR-041. Depois confira o [teste de isolamento da API](../backend/test/setlist-sharing.integration.test.ts) e a [jornada web](../apps/web/e2e-real/shared-setlist.spec.ts).

O [plano E1](development/E1_PLAN.md), o [checkpoint E1](development/E1_CHECKPOINT.md) e o [kickoff](development/CLAUDE_KICKOFF.md) preservam o contexto inicial.
