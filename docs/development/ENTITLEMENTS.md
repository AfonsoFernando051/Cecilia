# Planos e direitos de acesso (RF24, BR14, BR47, BR48, ADR-046)

O servidor diz qual é o plano da conta e o que ele libera. Hoje toda conta está no gratuito, com tudo liberado. Não há cobrança, preço, limite, avaliação nem bloqueio, e nada disso se implementa sem decisão do usuário.

> **30/12/2026:** a tela de Planos, o `useMyPlan` e os textos dela saíram da web e do app, a pedido do usuário ([BR79](../product/BUSINESS_RULES.md)). O servidor, o contrato e `PlansApi.mine()` continuam, para os apps já instalados e para uma decisão futura. O que segue sobre telas descreve a versão até a 1.3.0; elas estão no histórico do Git.

## Auditoria de 16/12/2026

Situação da `develop` 4737fc8, antes desta entrega, e depois dela.

| Parte | Antes | Depois |
|---|---|---|
| Modelo freemium | Aprovado no [PRD](../product/PRD.md), com recursos Premium só propostos | Igual: depende de decisão comercial |
| Tipos de plano e direito no `domain` | Implementado, sem regra | Regra `entitlementsOf`, com testes |
| Consulta no servidor | Ausente; `GET /me/entitlements` constava só da API inicial | Implementada |
| Persistência do plano | Ausente | Ausente de propósito: toda conta teria a mesma linha |
| Cliente da API no modo real | Respondia "indisponível" | Lê a rota e confere a resposta |
| Demonstração | Simulada, com um "Premium (proposta)" que continha exportação e rolagem, liberadas a todos | Mesma regra do servidor |
| Tela de Planos, web e app | Só na demonstração | Também no modo real, sem preço nem compra |
| Verificação por direito nos recursos | Ausente; nenhum código consulta o plano para liberar algo | Ausente de propósito: nenhum recurso está restrito |
| Confiança no cliente | Nenhuma encontrada | Nenhuma |
| Preço, limites, titular e cobrança | Sem decisão | Sem decisão |

## Como funciona

```mermaid
sequenceDiagram
  participant Tela as Planos (web ou app)
  participant Core as useMyPlan (app-core)
  participant API as GET /me/entitlements
  participant Caso as Entitlements
  participant Fonte as AccountPlans
  Tela->>Core: abre
  Core->>API: sessão da conta
  API->>Caso: of(userId)
  Caso->>Fonte: planOf(userId)
  Fonte-->>Caso: free
  Caso-->>API: entitlementsOf(free)
  API-->>Core: planId e entitlements, no-store
  Core-->>Tela: plano e o que ele libera
```

- **Regra**: `packages/domain/src/plans/entitlements.ts`. `ENTITLEMENTS` só lista o que o app já oferece. Uma ressalva: o app compilado sem `EXPO_PUBLIC_OFFLINE_DOWNLOADS=true` esconde Downloads, e Planos continua listando o acesso offline; a versão publicada exige a variável.
- **Servidor**: módulo `backend/src/entitlements`. `FreePlanForEveryAccount` é a fonte do plano enquanto não há assinatura.
- **Contrato**: `PlansApi.mine()` no `api-client`. O adaptador HTTP recusa um plano desconhecido e ignora um direito desconhecido, para o servidor ganhar direitos novos sem quebrar os apps instalados.
- **Telas**: `apps/web/src/features/plans` e `apps/mobile/src/features/plans`, com textos de `@missa/i18n`.

Resposta de hoje, para qualquer conta:

```json
{
  "planId": "free",
  "entitlements": [
    "core_journey",
    "public_catalog",
    "liturgy",
    "offline",
    "export",
    "auto_scroll"
  ]
}
```

## Quando a consulta falha

A falha não tira acesso a nada (BR48). Só a tela de Planos lê o plano. Sem resposta, ela diz que tudo continua liberado e oferece tentar de novo. O plano não fica guardado no aparelho.

## O que depende de decisão do usuário

1. Quais recursos serão Premium. O PRD propõe exportação, organização em escala, rolagem automática e personalização, mas a exportação e a rolagem foram liberadas a todos ([DECISIONS.md](../product/DECISIONS.md)).
2. O que muda para quem já usa um recurso que passe a ser pago.
3. Limites do gratuito, se houver.
4. Preço, moeda, período e avaliação gratuita.
5. Quem é o titular: a pessoa ou o ministério, e se o espaço pessoal conta.
6. Meio de cobrança na web e nas lojas, com as regras e taxas de cada uma.

## Como evoluir

Depois dessas decisões, e com um ADR novo:

1. Guardar a assinatura e trocar `FreePlanForEveryAccount` por um adaptador que a leia. O caso de uso e a rota não mudam.
2. Definir em `entitlementsOf` o que cada plano libera. Os testes do domínio exigem que o gratuito mantenha a jornada essencial e o offline (BR14).
3. No recurso restrito, o módulo dono declara a porta na própria `application`, e a composição a liga a `Entitlements`. O servidor recusa com `403 entitlement-required`.
4. No cliente, o direito só orienta a tela. Sem resposta, vale como liberado, e quem recusa é o servidor.
5. Atualizar os apps antes de pôr alguém num plano novo. O app instalado que recebe um plano desconhecido mostra "Algo deu errado" em Planos; o resto segue igual.

## Testes

```sh
pnpm --filter @missa/domain test src/plans
pnpm --filter @missa/backend exec vitest run src/entitlements
TEST_DATABASE_URL=... pnpm --filter @missa/backend exec vitest run test/entitlements.integration.test.ts
```

Nenhum plano pago foi validado, porque nenhum existe.

## Publicar e reverter

Publique a API antes da web e do app. A entrega não tem migração nem dado. Sem a rota (API antiga ou revertida), a resposta é 404, e a tela de Planos diz "Não encontrado", como se o plano tivesse sido retirado; o resto do app segue igual.
