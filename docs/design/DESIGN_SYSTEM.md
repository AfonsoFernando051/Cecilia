# Design system

Fonte atual: kit de handoff do canvas "Missa Música — Design system e protótipo", aplicado em 30/11/2026. Os valores vivem em `packages/design-tokens` e valem para web e mobile.

## Identidade
Verde (`primary` #243B32) e dourado (`gold` #C9A66B). Substitui a identidade azul-marinho e dourado da proposta inicial. Os pares de texto e fundo são verificados por teste de contraste WCAG nos dois temas.

- No tema claro, o dourado é só detalhe e nunca cor de texto (menos de 4,5:1). Acordes usam `chord`.
- Interface em Inter; letra e acordes da cifra em JetBrains Mono. As fontes são empacotadas com os apps.
- Botões e campos com raio de 10 px; cartões e painéis com 16 px, borda e sem sombra. Sombra só em sobreposições.
- Alvos de toque de 44 px ou mais; ícones Lucide com traço 1,75.
- Momento litúrgico em estilo de rubrica (`rubric`). Tom alterado no evento destacado com `keyChanged`.

## Navegação
Web: barra lateral a partir de 1024 px, com seletor de ministério, seções, próximos eventos e perfil. Abaixo disso, barra inferior com Início, Eventos, Biblioteca, Ministério e Perfil; telas de detalhe trocam a barra por um caminho de volta. Mobile: tabs equivalentes.

## Cifra e modo músico
A linha quebra só entre palavras, e o acorde fica sobre a sílaba. O modo músico não tem navegação global e usa tema próprio, escuro por padrão: sair, tema e tela cheia em cima; tom, tamanho da letra (14 a 32 px), acordes, modo foco e anterior/próxima embaixo. Posição no repertório e momento litúrgico ficam sempre visíveis. Mostra se a leitura vem de cópia baixada e qual a revisão. Suportar safe areas e paisagem em tablet.

## Ainda não recebido
Os artboards de referência (`design/reference/`) não estão no repositório; telas, textos e medidas que dependem deles foram definidos a partir do kit e deste documento.

Componentes: Button, Input, Select, Dialog, EventCard, SongRow, KeySelector, ChordSheet, SetlistEditor, LiturgicalMoment, DownloadStatus, EmptyState, ErrorState, PermissionGate (apenas UX), Skeleton. Estados normal, foco, desabilitado, carregando, erro e offline. Testar leitores de tela e contraste.

Telas: login/cadastro/recuperação; onboarding; dashboard; ministérios/membros/convites/permissões; eventos/lista/detalhe/editor; calendário; catálogo/busca/detalhe/contribuição; editor ChordPro; repertório e sugestões; modo músico; downloads; perfil/planos; moderação web. Não usar letras protegidas em mocks.

Fluxo principal: login → ministério → evento → calendário/modelo → sugestões/busca → repertório → tom → publicar → baixar → modo músico offline. Fluxos alternativos: convite expirado, sem permissão, catálogo vazio, download interrompido, revisão nova, conteúdo retirado.
