# Design system — proposta inicial
Identidade aprovada: azul-marinho e dourado. Tokens propostos: primary #14243D, primary-dark #0B1628, accent #C9A45C, background #F7F8FA, surface #FFFFFF, text #172438, muted #596579, dark-surface #17263D. Dourado decorativo ou sobre azul escuro; validar contraste antes de usar em texto. Inter para interface, fonte monoespaçada opcional para cifras; renderizar segmentos sem depender de espaços.

Web: sidebar, seletor de ministério, área principal; mobile: tabs Início, Eventos, Músicas, Ministérios, perfil no cabeçalho. Modo músico sem navegação global, controles grandes, tema escuro, fonte ajustável, indicação offline e revisão. Suportar safe areas e orientação paisagem em tablet.

Componentes: Button, Input, Select, Dialog, EventCard, SongRow, KeySelector, ChordSheet, SetlistEditor, LiturgicalMoment, DownloadStatus, EmptyState, ErrorState, PermissionGate (apenas UX), Skeleton. Estados normal, foco, desabilitado, carregando, erro e offline. Testar leitores de tela e contraste.

Telas: login/cadastro/recuperação; onboarding; dashboard; ministérios/membros/convites/permissões; eventos/lista/detalhe/editor; calendário; catálogo/busca/detalhe/contribuição; editor ChordPro; repertório e sugestões; modo músico; downloads; perfil/planos; moderação web. Não usar letras protegidas em mocks.

Fluxo principal: login → ministério → evento → calendário/modelo → sugestões/busca → repertório → tom → publicar → baixar → modo músico offline. Fluxos alternativos: convite expirado, sem permissão, catálogo vazio, download interrompido, revisão nova, conteúdo retirado.
