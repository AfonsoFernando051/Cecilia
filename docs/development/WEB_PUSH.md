# Web Push: avisos no navegador (RF43, RF44, BR45, ADR-044)

O servidor envia direto ao serviço de push de cada navegador, com padrões abertos e sem serviço pago: Web Push (RFC 8030), conteúdo cifrado (RFC 8291) e VAPID (RFC 8292). Veja antes [como os avisos funcionam](NOTIFICATIONS.md).

## Ativar neste navegador

```mermaid
sequenceDiagram
  actor P as Pessoa
  participant W as Perfil (web)
  participant N as Navegador
  participant A as API
  P->>W: Ativar neste navegador
  W->>N: pede a permissão
  N-->>W: concedida
  W->>N: inscreve com a chave pública VAPID
  N-->>W: endereço e chaves
  W->>A: POST /push/subscriptions
  A->>A: confere o serviço de push e as chaves
  A-->>W: 204
```

- A permissão só é pedida pelo clique. Recusar não afeta mais nada.
- Ao abrir a web, o navegador ativo manda a inscrição de novo, porque ela pode ter mudado. Se a permissão foi retirada, a web o desativa. Nada é perguntado.
- Renovar nunca ativa: se a pessoa desativou os avisos nesse meio-tempo, talvez em outra aba, o servidor ignora o endereço.
- Desativar e sair também desfazem a inscrição guardada no navegador e tiram os avisos da tela.
- Entrar com outra conta encerra a sessão que o navegador tinha, e os avisos da conta anterior param.
- A inscrição é da sessão. Sair, trocar a senha ou excluir a conta a desfaz.

## Receber e abrir

O service worker é o mesmo da entrada sem internet (`/offline-worker.js`), registrado uma vez só. Ele mostra a notificação; um aviso novo do mesmo evento e tipo substitui o anterior. No clique:

1. se uma aba já está no evento, volta a ela;
2. senão, reaproveita uma aba no Início, em Eventos, no Calendário, na Biblioteca ou em Downloads, que navega para o evento sem recarregar;
3. nas outras telas, abre uma aba nova: elas podem ter texto ou repertório não salvo, ou estar no modo músico;
4. sem aba, abre uma.

A tela do evento confere a sessão e o acesso como sempre. Do aviso só vem o identificador do evento: o endereço é montado pelo service worker, então o aviso não leva a outro site.

## Configurar o servidor

```sh
pnpm --filter @missa/backend push:keygen
```

| Variável | Conteúdo |
|---|---|
| `WEB_PUSH_PUBLIC_KEY` | Chave pública do par. Não é segredo: o navegador a recebe |
| `WEB_PUSH_PRIVATE_KEY` | **Segredo.** Assina cada envio |
| `WEB_PUSH_SUBJECT` | Contato para o serviço de push, `mailto:` ou `https:` |

As três vão juntas. Com uma faltando ou um par que não combina, a API não sobe. Sem nenhuma, o canal fica desligado, e o Perfil diz que os avisos ainda não estão disponíveis. O passo da homologação está no [DEPLOY.md](DEPLOY.md).

**Trocar o par** invalida todas as inscrições. Cada navegador se inscreve de novo na próxima vez que a pessoa abrir a web; até lá, não recebe.

## Segurança

- O servidor faz um pedido a um endereço que vem do navegador. Para ninguém usá-lo para alcançar outra máquina, só aceita HTTPS na porta 443, sem IP, nos serviços conhecidos: Google, Mozilla, Microsoft e Apple. A lista é conferida na inscrição e a cada envio, e redirecionamentos não são seguidos.
- As chaves da inscrição são conferidas: 65 octetos de um ponto válido e 16 de segredo.
- O conteúdo só abre no navegador inscrito. O serviço de push vê o horário do envio, o tamanho e o prazo, não o texto.
- A política de segurança de conteúdo não mudou: quem fala com o serviço de push é o navegador, não a página.

## Navegadores

| Navegador | Situação |
|---|---|
| Chrome, Edge, Opera e Samsung Internet | Recebem, inclusive com a web fechada e o navegador em segundo plano |
| Firefox | Recebe; no computador, só com o navegador aberto |
| Safari no Mac | Recebe, a partir do macOS 13 |
| Safari no iPhone e no iPad | Só com a web adicionada à Tela de Início (iOS 16.4 ou mais novo) e um manifesto, que a web **não tem**. Hoje o Perfil diz que o navegador não recebe notificações |
| Brave | Só com o serviço de push ligado nas configurações dele |
| Janela anônima | Em geral recusa |

Essas situações vêm da documentação dos navegadores. Nenhum foi conferido num aparelho com o Cecília ainda.

## Observar

| Métrica | O que conta |
|---|---|
| `cecilia_push_deliveries_total{channel="web"}` | Envios por tipo e resultado. `sent` é aceito pelo serviço, não lido pela pessoa |
| `cecilia_push_subscriptions_total{channel="web"}` | Pedidos de inscrição: `active`, `refused` (endereço ou chaves recusados) e `unavailable` |
| `cecilia_push_subscriptions_expired_total{channel="web"}` | Inscrições que o serviço disse que não valem mais; esperam a renovação |

Muitos `failed` com `Web push refused with status 403` no log costumam indicar par VAPID trocado.

## Testar

```sh
export TEST_DATABASE_URL=postgresql://missa:missa@127.0.0.1:5432/missa_test
pnpm --filter @missa/backend exec vitest run src/notifications test/web-push.integration.test.ts
pnpm --filter @missa/app-core test src/notifications
pnpm --filter @missa/web test src/features/notifications src/features/profile src/providers
cd apps/web && npx playwright test -c playwright.real.config.ts web-push.spec.ts --browser=chromium
```

- **Servidor:** um serviço de push local recebe o envio, decifra com a chave do navegador e confere a assinatura. A cifra é conferida com o exemplo da RFC 8291.
- **Web:** a jornada usa a API e o service worker de verdade. A permissão e o serviço de push do navegador são de mentira, para não depender do Google. No Chromium, o teste entrega uma mensagem ao service worker e confere a notificação mostrada.
- **`next dev`:** o service worker só existe no build de produção, então ativar falha. Use o build.

**Nada disso prova a entrega real.** Falta o roteiro abaixo.

## Roteiro em navegador real

1. Ative em Chrome, Firefox e Safari do Mac, com contas diferentes.
2. Crie um evento para daqui a 20 minutos e escolha "15 minutos antes".
3. Com a web aberta, em outra aba e fechada, confira o aviso e o clique.
4. Saia da conta e confira que a tela de entrada abre e que o próximo aviso não chega. No Safari, é o ponto a olhar: o WebKit da CI travava aqui.
5. Bloqueie as notificações do site e confira a orientação no Perfil.
6. Reinicie sem internet e confira que a entrada offline continua abrindo.

## Limites e pendências

- **iPhone e iPad:** a web precisa virar um app instalável (manifesto, nome, ícones e tela própria). É uma decisão de produto, porque muda como a web se apresenta.
- **Homologação em 20/12/2026.** VAPID configurado e inscrição real confirmada no Chrome. Falta validar a chegada de um aviso com a aba fechada. Veja o [registro do ensaio](../production/WEB_ACCEPTANCE_2026-12-20.md).
- Se o navegador trocar ou perder a inscrição com a web fechada (`pushsubscriptionchange`), os avisos param e voltam quando a pessoa abrir a web. Ela não precisa ativar de novo.
- O service worker novo só assume quando todas as abas antigas fecham. Na primeira publicação, quem ativar com a web já aberta só vê os avisos depois de fechá-la e abri-la.
- Saem até 5 avisos ao mesmo tempo, com até 10 segundos de espera por navegador, e os de início saem antes dos de repertório. Com um serviço de push fora do ar, os demais continuam a sair; se forem muitas as inscrições nele, a rodada ainda pode passar de um minuto.
- Não há silêncio por ministério nem horário de não perturbar.
- O [rascunho de privacidade](../production/PRIVACY_POLICY.md) inclui os serviços de push dos navegadores. Revisão e publicação pendentes.
