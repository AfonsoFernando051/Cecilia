# App Store · preparação de iPhone e iPad

[Frente 4 · distribuição e ensaio do build 2 em 22/12/2026](DISTRIBUTION_2026-12-22.md)

[Atualização de 20/12/2026 · iOS, operação, privacidade e decisão de lançamento](IOS_OPERATIONS_2026-12-20.md)

Revisão do repositório em 16/12/2026 · `257bc42` · pt-BR. O projeto Expo habilita iPad e iPhone. Este documento prepara a revisão. Não foi executado build nativo, envio ao TestFlight, contratação ou submissão. A [participação no programa Apple](https://developer.apple.com/programs/enroll/) pode exigir anuidade. Usar apenas recursos e acesso já disponíveis. Sem equipe habilitada, registrar bloqueio externo e parar antes do envio.

## Decisões necessárias antes do candidato

| Tema | O que foi verificado | Como concluir |
|---|---|---|
| Entrada com Google | Existe [adaptador Google](../../apps/mobile/src/providers/google-identity.ts). Não localizei fluxo equivalente de login privado da Apple no cliente auditado. | Se Google continuar como login de conta primária, demonstrar opção equivalente com as propriedades da [regra 4.8](https://developer.apple.com/app-store/review/guidelines/#login-services) ou documentar a exceção aplicável. Avaliar Sign in with Apple. E-mail e senha, sozinhos, não demonstram ocultação do e-mail. Não retirar Google sem decisão do produto. |
| Conteúdo colaborativo | Há envio de músicas, moderação e denúncias. | Demonstrar filtro, denúncia, resposta em tempo adequado, bloqueio de participantes abusivos e canal público de contato conforme [regra 1.2](https://developer.apple.com/app-store/review/guidelines/#user-generated-content). Confirmar autorização para exibir, transpor, baixar e exportar o conteúdo. |
| Push | O [módulo do backend](../../backend/src/notifications/notifications.module.ts) compõe o envio Android por FCM. O suporte do contrato a `ios` não entrega mensagens por APNs. | Implementar e homologar APNs se fizer parte da versão. Verificar capability, ambiente do entitlement, servidor e permissão do aparelho. Sem canal, conferir a mensagem de indisponibilidade e registrar decisão sobre o escopo. |
| Privacidade | Há microfone para o afinador, serviços Google, conta, notificações e cópias locais. | Comparar o [inventário](DATA_INVENTORY.md) com o binário e os SDKs. A [ficha de privacidade](https://developer.apple.com/app-store/app-privacy-details/) deve considerar terceiros e uso efetivo. Não extrapolar processamento local do áudio para todos os dados. |
| Exclusão | O [guia de uso](../product/GUIA_DE_USO.md) cobre o pedido pela conta. | Concluir solicitação no próprio app, inclusive com conta Google. Confirmar encerramento das sessões e efeito de nova entrada durante o prazo. Abrir no navegador apenas a política ou o suporte não basta para a [regra 5.1.1(v)](https://developer.apple.com/app-store/review/guidelines/#data-collection-and-storage). |

## Preparação técnica

1. Conferir [exigências de envio](https://developer.apple.com/support/upcoming-requirements/) no dia do upload. Na consulta, a Apple pede Xcode 26 ou posterior e SDK iOS/iPadOS 26 para o envio. O SDK de compilação é distinto da versão mínima do sistema suportado.
2. No Mac da equipe, verificar identificador `br.com.cecilia`, Team, certificados, perfil, versão pública e número de build único. O [app.json](../../apps/mobile/app.json) habilita `supportsTablet`, e declara a versão 1.0.0 e o `buildNumber` 2. Comparar os valores efetivos do Archive com o App Store Connect.
3. Configurar `EXPO_PUBLIC_API_MODE=real`, `EXPO_PUBLIC_API_URL` HTTPS com `/api/v1` e `EXPO_PUBLIC_OFFLINE_DOWNLOADS=true`. Conferir `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` e a URL de retorno conforme [Google](../development/GOOGLE_SIGN_IN.md). Não aceitar o esquema de fallback `nao-configurado` em candidato que anuncie Google.
4. Definir `EXPO_PUBLIC_INVITATION_ORIGIN` com o domínio HTTPS canônico sem porta personalizada. Conferir `applinks` no Archive e `INVITATION_IOS_TEAM_ID` na web. A [rota de associação](../../apps/web/src/app/.well-known/apple-app-site-association/route.ts) exige identificador de equipe com dez caracteres alfanuméricos maiúsculos. Comparar o resultado com o application identifier assinado. O arquivo `/.well-known/apple-app-site-association` deve servir `/invite` e `/shared-setlist`. Testar a abertura fora do Safari, com o app encerrado e aberto, antes e depois do login.
5. Em checkout isolado, gerar o projeto nativo conforme o fluxo Expo da equipe e abrir o workspace iOS no Xcode. Confirmar a descrição do microfone, a ausência de gravação em segundo plano, os [manifestos e assinaturas de SDKs](https://developer.apple.com/support/third-party-SDK-requirements/) aplicáveis e as APIs que exigem motivo declarado. Revisar criptografia e respostas de exportação com o responsável. Não assumir uma isenção.
6. Gerar Archive de distribuição, validar no Organizer e guardar símbolos por build. Só enviar com autorização. O export de JavaScript da CI não substitui Archive, assinatura ou teste em aparelho.
7. No [TestFlight](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testflight-overview/), começar com a equipe interna. Para teste externo, preparar informações de revisão e aguardar a análise quando solicitada. Testar instalação limpa, atualização, rotação, VoiceOver e modo avião em iPhone e iPad. Registrar modelos, versões, build e resultado no [aceite](ACCEPTANCE_TESTS.md).

## Ficha editorial sugerida

| Campo | Texto |
|---|---|
| Nome | Cecília |
| Subtítulo | Cifras e repertórios em grupo |
| Categoria sugerida | Música |
| Palavras-chave | missa,ministério,violão,ensaio,acordes,tons,celebração,músico,liturgia,playlist |
| Texto promocional | Prepare a sequência do ensaio, combine os tons com o grupo e ajuste a leitura de cada cifra na hora de tocar. |

**Descrição**

> Organize a música de missas, encontros e ensaios. Você pode começar em seu espaço pessoal ou compartilhar a preparação com os músicos de um ministério.
>
> Busque uma música na Biblioteca, monte uma playlist de estudo e escolha o tom de cada item no repertório. Depois da publicação, a equipe consulta a mesma revisão.
>
> No modo músico, ajuste a fonte, mostre ou esconda acordes e mude o tom de leitura sem alterar o combinado. Permita o microfone para reconhecer notas no afinador ou no Treino vocal.
>
> A entrada exige uma conta. Consultar a Biblioteca, editar e publicar requer conexão.

Após validar a reabertura offline no candidato, acrescentar “Baixe uma playlist ou um repertório publicado para tocar sem internet. Renove a cópia em até sete dias.” Não anunciar APNs, calendário oficial, cobrança ou capacidades sem aceite. Revisar [campos e limites da ficha](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information/) antes do envio.

## Materiais e instruções para revisão

- O [ícone fonte](../../apps/mobile/assets/icon.png) tem 1024 × 1024, RGB. Conferir o asset catalog final no Archive. Preparar capturas da família iPhone grande e de iPad de 13 polegadas em dimensões aceitas pelo [App Store Connect](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/). Não escalar uma moldura Android.
- Produzir quatro telas reais por família. **Início** com ensaio sintético, **Biblioteca** com conteúdo próprio autorizado, **Evento** com ordem e tons e **Modo músico** com leitura ampliada. No iPad, conferir também a paisagem antes de escolher a captura. Evitar fotos de pessoas, conteúdo protegido, identificadores, códigos, e-mails e locais reais.
- Publicar URL de suporte com contato e política revisada em HTTPS, preencher classificação etária, direitos de conteúdo e declarações de privacidade. Declarar recursos de acessibilidade apenas após a [verificação correspondente](ACCESSIBILITY.md).
- Nas notas privadas para revisão, descrever em qual conta abrir o ensaio e incluir acesso funcional somente no campo seguro. Usar conta sem privilégios globais e outra descartável para exclusão. Manter o backend acessível durante a revisão e evitar dependência de um convite, que a coordenação pode revogar.

**Texto sugerido para a equipe de revisão**

> Sign in with the supplied review account. Open Início, select the rehearsal and open its published setlist in Modo músico. The tuner requests microphone permission only when used. Denying it does not prevent access to the setlist. To request account deletion, use the separate disposable account and open Perfil → Excluir minha conta.

**Registro mínimo de liberação** · Versão e build, Team conferido sem dados secretos, hash do artefato, aparelhos e SO, links de evidências sanitizadas, responsável pela revisão, pendências Apple e decisão. Em caso de falha, suspender a distribuição do build afetado e testar o sucessor. Não prometer que uma versão instalada poderá ser revertida automaticamente.
