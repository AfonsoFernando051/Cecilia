# Cecília · preparação para produção

[Frente 11 · avaliação de segurança (teste e auditoria) em 23/12/2026](SECURITY_ASSESSMENT_2026-12-23.md)

[Frente 10 · reavaliação do piloto web e Android em 23/12/2026](PILOT_2026-12-23.md)

[Frente 9 · monitoramento, recuperação e carga em 22/12/2026](MONITORING_RECOVERY_2026-12-22.md)

[Frente 8 · infraestrutura e preparação de publicação em 22/12/2026](INFRA_RELEASE_2026-12-22.md)

[Frente 7 · auditoria de catálogo e privacidade em 22/12/2026](CATALOG_PRIVACY_2026-12-22.md)

[Frente 6 · aceite de web e Android em 22/12/2026](WEB_ANDROID_ACCEPTANCE_2026-12-22.md)

[Frente 5 · avaliação para piloto em 22/12/2026](PILOT_2026-12-22.md)

[Frente 4 · distribuição e ensaio do build 2 em 22/12/2026](DISTRIBUTION_2026-12-22.md)

[Frente 3 · recuperação, monitoramento, carga e reversão em 22/12/2026](OPERATIONS_2026-12-22.md)

[Frente 2 · segurança, retenção e orientações de privacidade em 21/12/2026](SECURITY_PRIVACY_2026-12-21.md)

[Frente 1 · aceite funcional de 21/12/2026](FUNCTIONAL_ACCEPTANCE_2026-12-21.md)

[Atualização de 20/12/2026 · iOS, operação, privacidade e decisão de lançamento](IOS_OPERATIONS_2026-12-20.md)

[Frente 3 · validação Android de 20/12/2026](ANDROID_ACCEPTANCE_2026-12-20.md)

[Frente 2 em 20/12/2026 · web de homologação e testes](WEB_ACCEPTANCE_2026-12-20.md)

Histórico de 16/12 · [Ensaio isolado da Frente 2](FRONT_2_ACCEPTANCE.md) sobre 03804fa, incluindo os quatro trabalhos locais ainda fora da develop.

**Atualização sobre `a22ae46`** — [Frente 1 e verificações de publicação](RELEASE_READINESS.md). A limpeza transacional de notificações foi corrigida e testada localmente. Conferir dados residuais históricos e o prazo antes do aceite. Os resultados abaixo mantêm a referência à revisão originalmente auditada.

**Decisão recomendada em 16/12/2026 — aguardar antes da publicação pública.** A base examinada é a [develop em 257bc42](https://github.com/AfonsoFernando051/Cecilia/commit/257bc42). A equipe pode ensaiar com contas e conteúdos sintéticos em ambiente isolado. Não há aceite completo do candidato nas três plataformas.

Comece pela [lista de liberação](RELEASE_CHECKLIST.md). Os documentos desta pasta são material de operação e revisão. Não substituem o [PRD](../product/PRD.md), as decisões aprovadas ou o [fluxo Git](../development/GIT_FLOW.md).

## Principais resultados

| Verificação | Resultado | Onde investigar |
|---|---|---|
| Carga local | Reteste sobre `4737fc8` com 49.140 leituras antes e depois, sem erros. Após a correção, p95 do repertório de 215 a 239 ms com 100 participantes. | [Medições](PERFORMANCE.md) e [suíte reproduzível](../../tooling/performance/README.md) |
| Isolamento, sessões, privacidade e logs | 161 testes passaram em 13 arquivos. O pnpm não retornou avisos conhecidos na data. | [Auditoria defensiva](SECURITY_AUDIT.md) |
| Recuperação | Três casos passaram no PostgreSQL 17.7 descartável. Falta evidência do banco gerenciado. | [Restauração](BACKUP_RECOVERY.md) e [continuidade](DISASTER_RECOVERY.md) |
| Operação | Quatro sondas HTTP 200. O Prometheus respondeu às oito consultas. Falta comprovar e-mail de falha e recuperação. | [Sondas e painel](OBSERVABILITY_CHECK.md) e [incidentes](INCIDENT_RESPONSE.md) |
| Acessibilidade | 240 verificações de contraste passaram. Navegação e leitores de tela ainda exigem validação. | [Acessibilidade](ACCESSIBILITY.md) e [28 casos de homologação](ACCEPTANCE_TESTS.md) |
| Privacidade | Há divergência no prazo de eliminação e risco de persistência de registros de notificação. | [Auditoria](PRIVACY_AUDIT.md) e [inventário](DATA_INVENTORY.md) |

## Preparação por responsável

- **Produto e revisão jurídica** — preencher e revisar [privacidade](PRIVACY_POLICY.md) e [termos](TERMS_OF_USE.md). São minutas, sem publicação ou aceite presumido.
- **Operação e engenharia** — conferir [infraestrutura](INFRASTRUCTURE.md), [custos por cenário](COST_ESTIMATION.md), [versões, simulação e rollback](RELEASE_PROCESS.md).
- **Distribuição** — preparar assinaturas, contas, declarações e materiais com os guias da [Google Play](GOOGLE_PLAY.md) e da [App Store](APP_STORE.md).
- **Qualidade** — usar a mesma revisão e matriz de evidências para coordenador, músico, espaço pessoal, moderação, administração e contas sem acesso.

## Integração com as mudanças em paralelo

A preparação inicial criou arquivos apenas em `docs/production/` e `tooling/performance/`. As frentes de Web Push, preferências, recorrências e direitos em branches paralelas não estão incluídas na evidência acima. Após a integração, congelar o novo SHA, comparar mudanças de contrato, tratamento de dados e service worker e repetir os casos indicados no checklist.

O trabalho utilizou ferramentas locais, dependências já existentes e consultas de leitura à homologação. Nenhuma compra, publicação ou mudança em conta externa. A infraestrutura atual e as lojas podem exigir pagamento para operar. Não assuma que uma simulação de custo é uma autorização para contratar.
