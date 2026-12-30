# Notificações: lembretes dos eventos (RF43, RF44, BR44, BR45, ADR-044)

Como os avisos funcionam de ponta a ponta e o que existe em cada plataforma, em 20/12/2026. O canal do navegador tem um guia próprio: [Web Push](WEB_PUSH.md).

## Três coisas diferentes

| | O que é | Onde fica | Quem muda |
|---|---|---|---|
| Preferências | Se cada aviso sai, quando começa e de quanto em quanto tempo se repete | Na conta, em `notification_preferences`; valem em todos os aparelhos | Perfil → Sua conta → Notificações |
| Ativação | Se este aparelho ou navegador recebe | Na sessão, em `push_subscriptions` | Perfil → Neste aparelho |
| Permissão | Se o sistema deixa mostrar | No aparelho ou no navegador; o servidor não a conhece | A pergunta do sistema, depois do toque em ativar, ou as configurações dele |

Desativar num aparelho não muda as preferências nem os outros aparelhos. Sair da conta desfaz a ativação.

## Do evento ao aviso

```mermaid
flowchart TD
  R[Rodada a cada minuto] --> L[Apaga inscrições de sessões encerradas]
  L --> C[Eventos agendados dos próximos 8 dias<br/>e membros ativos com aparelho]
  C --> D{dueReminder:<br/>há aviso devido?}
  D -- não --> F[Nada]
  D -- sim --> G[Grava em notification_deliveries]
  G -- já existia --> F
  G -- gravou --> E{Canal do aparelho}
  E -- android --> FCM[FCM HTTP v1]
  E -- web --> WP[Serviço de push do navegador]
  FCM --> X{Resposta}
  WP --> X
  X -- aceito --> U[Marca last_used_at]
  X -- endereço não vale mais --> A[Marca como vencida e espera a renovação]
  X -- outra falha --> M[Mantém para o próximo aviso]
```

- A decisão é tomada na hora do envio. Por isso, evento cancelado, finalizado, iniciado ou remarcado, repertório publicado, membro removido e preferência mudada já contam.
- Saem até 5 avisos ao mesmo tempo, os de início antes dos de repertório, e cada envio desiste após 10 segundos sem resposta.
- O envio é gravado antes de sair, único por pessoa, evento, tipo e instante. Uma rodada repetida ou uma segunda máquina não o repete. O custo: um aviso que falhou não é tentado de novo, e o próximo instante da frequência é o que vale.
- O aviso expira no início do evento. Sem rede, o aparelho o recebe ao reconectar, se ainda valer.

## Avisos da escala

`RosterNotices` faz a própria rodada a cada minuto (BR60, ADR-054). Quem recebe e quando sai de `dueRosterNotices`, no domínio; o envio, o registro e os canais são os mesmos dos lembretes (`NoticeDelivery`). Uma chave só no Perfil liga e desliga os três avisos.

## Avisos de contas novas

Para quem administra a plataforma (BR85, ADR-060). `SignupNotices` roda a cada minuto e manda uma notificação com as contas da rodada; `SignupDigest` roda a cada hora e, a partir das 8h de São Paulo, manda por e-mail as contas do dia anterior. A escolha fica em Usuários → Contas novas. O toque abre essa área.

## Estado por plataforma

| Plataforma | Preferências | Ativação | Entrega | Homologação |
|---|---|---|---|---|
| Android | No Perfil | Neste aparelho | FCM | Galaxy A34 com servidor descartável. [Android 16 emulado](../production/ANDROID_ACCEPTANCE_2026-12-20.md) com FCM da homologação, recebimento em segundo plano, toque e desativação verificados |
| Web | No Perfil | Neste navegador | Web Push | Homologação com VAPID. Inscrição e remoção validadas no Chrome. Entrega externa pendente |
| iOS | No Perfil do app | Sem efeito: o canal está desligado | APNs não implementado; depende da conta de desenvolvedor da Apple | Não |

## Onde está o código

| Parte | Caminho |
|---|---|
| Quando cada aviso sai | `packages/domain/src/notifications` |
| Rodada, inscrições e preferências | `backend/src/notifications/application` |
| FCM, Web Push, SQL e textos | `backend/src/notifications/infrastructure` |
| Porta `PushDevice`, ativação e renovação | `packages/app-core/src/notifications` |
| Adaptador do app | `apps/mobile/src/providers/expo-push-device.ts` |
| Adaptador da web e service worker | `apps/web/src/providers/web-push-device.ts`, `apps/web/public/offline-worker.js` |

## O que nunca é registrado

Token, endereço e chaves da inscrição, título do evento, texto do aviso e dados da pessoa ficam fora de logs e métricas. As métricas levam só canal, tipo e resultado ([observabilidade](OBSERVABILIDADE.md)).
