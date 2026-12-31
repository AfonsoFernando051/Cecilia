# Design system

Fonte atual: kit de handoff do canvas "Missa Música — Design system e protótipo", aplicado em 30/11/2026, com as cores do canvas "Paletas Missa Música", aplicadas em 07/12/2026. Os valores vivem em `packages/design-tokens` e valem para web e mobile.

## Identidade
A pessoa escolhe a paleta e, em separado, claro, escuro ou do sistema (padrão). As duas escolhas ficam no Perfil e são lembradas no aparelho, não na conta.

| Paleta | `primary` claro | `primary` escuro |
|---|---|---|
| Cecília (padrão desde 20/12/2026: marinho e dourado do ícone) | #1F3A68 | #E9B748 |
| Laranja quente | #C2410C | #FF8A4C |
| Verde vivo | #157347 | #4ACB8B |
| Azul-petróleo | #0B6E8A | #4FC3E0 |
| Clássico (identidade anterior, verde e dourado) | #243B32 | #A8C8B4 |

A Cecília tem neutros próprios: marfim e marinho no claro (dourado só como detalhe), marinho e dourado no escuro, com rubrica no vermelho do missal; a marca é marinho com dourado nos dois modos. Laranja, verde e azul-petróleo usam os mesmos neutros e mudam só o destaque. Os pares de texto e fundo são verificados por teste de contraste WCAG nas quatro paletas, nos dois modos. Cores litúrgicas, de erro e de sucesso não dependem da paleta escolhida; a Clássico mantém os próprios neutros, sucesso e aviso. O hover dos botões preenchidos usa `primaryHover` e `destructiveHover`, cores opacas que escurecem no claro e clareiam no escuro; transparência sobre o fundo não serve, porque reduz o contraste do texto.

- No tema claro, `gold` (detalhe da paleta) nunca é cor de texto (menos de 4,5:1). Acordes usam `chord`.
- A marca usa `logoBackground` e `logoMark`: seguem a paleta e não mudam entre claro e escuro.
- Interface em Inter; letra e acordes da cifra em JetBrains Mono. As fontes são empacotadas com os apps.
- Botões e campos com raio de 10 px; cartões e painéis com 16 px, borda e sem sombra. Sombra só em sobreposições.
- Alvos de toque de 44 px ou mais; ícones Lucide com traço 1,75. Nos botões de compartilhar, WhatsApp, Telegram e Instagram usam o ícone da marca, na cor dela, ao lado do nome; o mesmo vale para YouTube e Spotify em "Abrir no YouTube" e "Abrir no Spotify".
- Listas de opções (`select`) usam a seta do app, o chevron do Lucide de 20 px na cor do texto secundário, a 12 px da borda direita: a mesma distância do texto à esquerda. A seta do navegador ficava colada à borda. O controle de tom (`key-value`) continua sem seta.
- Momento litúrgico em estilo de rubrica (`rubric`). Tom alterado no evento destacado com `keyChanged`.

## Ícone do aplicativo

A marca pequena (`LogoMark`) é o órgão do ícone: quatro tubos sobre a base, dentro do halo, em `logoMark` sobre `logoBackground`. O ícone completo, o medalhão de Santa Cecília ao órgão, aparece no painel da marca das telas de acesso ([cecilia-medalhao.webp](../../apps/web/public/brand/cecilia-medalhao.webp)), sempre em marinho e dourado, em qualquer paleta: é a identidade do produto, não um destaque escolhido. No computador, o painel fica ao lado do formulário, com o que o app faz e os tubos do órgão ao fundo; no celular, compacto, acima dele.

O [original do ícone Cecília](cecilia-icon-original.png) é a referência visual. Na web, o Next.js usa [favicon.ico](../../apps/web/src/app/favicon.ico), [icon.png](../../apps/web/src/app/icon.png) e [apple-icon.png](../../apps/web/src/app/apple-icon.png). No mobile, o Expo usa [icon.png](../../apps/mobile/assets/icon.png) e configura o [ícone adaptativo do Android](../../apps/mobile/assets/adaptive-icon.png) com fundo `#13213e`. [Configuração do Expo](../../apps/mobile/app.json)

## Capotraste (web)
O capotraste é um botão curto ("Sem capo", "Capo 2"), destacado com `keyChanged` quando há capotraste. Ele abre o braço do violão: a pessoa escolhe a casa (botões de opção, com as setas do teclado), vê o tom que continua soando e as formas que vai tocar, e recebe as casas até a 7ª em que a música cabe em formas abertas, sem pestana (`openShapeCapos`, em `@missa/chords`). Nas linhas do repertório só o botão aparece; na cifra, tom e capotraste ficam juntos no painel "Ajustes de leitura".

## Apresentação (BR52)
No marinho e dourado do ícone, em qualquer paleta e modo, como o acesso. Indicador de passo em texto ("Passo 2 de 6") e pontos decorativos, o ícone do passo num quadro dourado, rubrica em dourado, título, texto e as funcionalidades em pílulas. O botão principal é dourado com texto marinho; Voltar é contornado e Pular, discreto. O último passo traz as três formas de começar como botões de opção em cartão. Na web larga, o medalhão e o nome ficam à esquerda; no app e na web estreita, o medalhão só nas boas-vindas. Ao mudar de passo, o foco vai ao título novo.

## Treino vocal (web)
`/vocal` lista as rotinas de aquecer e desaquecer, com a duração num quadro como o do tom, as trilhas para evoluir a voz, com ícone e o nível em que a pessoa está, e os exercícios livres em cartões com ícone; o interruptor da sugestão fecha a tela. `/vocal/<rotina ou exercício>` mostra o passo, o tempo num anel no destaque da paleta, as vozes e o andamento em botões de opção e Ouvir, Pausar e Pular; enquanto o som guia, um quadro de altura fixa troca as escolhas pelo aviso do momento em rubrica, a sílaba e a nota, com a borda no destaque da paleta na vez de cantar; no fim, "Voz aquecida". `/vocal/<trilha>` mostra antes o objetivo, os níveis em botões de opção, a contagem de treinos e os exercícios do nível; no fim, "Como a voz ficou?" em três botões, e a resposta dá lugar ao que mudou, sem nota nem comparação. Com o microfone ligado, uma linha de altura fixa abaixo do aviso diz onde a voz está, por ícone e texto (a cor só reforça o "No lugar"), sem região viva, para o leitor de tela não falar por cima do canto; o resultado do tom aparece no respiro e fica durante o exemplo seguinte. A sugestão (BR50) é um cartão com borda `primary`, o tempo até o evento em rubrica e as ações "Começar aquecimento" e "Agora não".

No app, o Treino vocal, o afinador e o metrônomo ficam nos Atalhos do Início, sem aba própria; as abas continuam as mesmas. O tempo, os passos e as notas vêm do mesmo caso de uso na web e no app (`useWarmupSession`, em `@missa/app-core`); cada plataforma desenha a sua tela. As notas de referência saem da mesma síntese na web e no app (`synthesizeTones`, em `@missa/chords`), com harmônicos em vez de senoide pura; no app, viram um WAV gerado no aparelho (`tonesWav`) e tocado pelo `expo-audio`.

## Navegação
Web: barra lateral a partir de 1024 px, com seletor de ministério, seções em grupos (o ministério: Início, Eventos, Calendário e Ministério; "Para tocar": Biblioteca, Playlists, Downloads, Afinador, Metrônomo e Treino vocal; "Conta": Perfil, Manual, Baixar o app e Apoiar o Cecília; "Administração", só para quem a tem), próximos eventos (menos no Início) e perfil. O Perfil leva a Notificações (`/profile/notifications`: os avisos neste navegador e, abaixo, quando cada aviso sai, em botões de opção com um resumo em texto) e a Aparência (`/profile/appearance`), telas de detalhe com caminho de volta ao Perfil. Abaixo disso, barra inferior com Início, Eventos, Biblioteca, Playlists, Ministério e Perfil (seis itens); telas de detalhe trocam a barra por um caminho de volta, que no computador fica acima do conteúdo. Mobile: tabs equivalentes, com Playlists depois de Biblioteca (seis abas para todos; Usuários, de quem administra a plataforma, fica em "Mais seções" do Perfil, porque a sétima aba apertava as outras). O Afinador fica na barra lateral e, abaixo de 1024 px, entre as outras seções do Perfil, em qualquer modo, porque não depende de conta nem de servidor; o Início tem um atalho para ele.

## Linguagem visual (web)
Missal e cancioneiro, aprovada pelo usuário em 14/12/2026 (canvas "Cecília — proposta de identidade visual").
- Folhinha: a data dos eventos como a folhinha da paróquia, com o mês na faixa, o dia grande e o dia da semana; o retiro mostra o período ("18–20", "sex–dom"). Faixa `primary` no destaque e no que está em andamento, `secondary` no que vem, `muted` no passado e no cancelado. É desenho: a data por extenso fica para o leitor de tela.
- Fita: o marcador do missal, em `primary`, no evento em andamento (cartão, linhas e barra lateral).
- Rubrica: status e momentos da missa em maiúsculas na cor `rubric`.
- Selo: a categoria da música com o mesmo ícone dos cartões da Biblioteca; Resenha/Fraternidade em tom neutro. Momento e categoria nunca têm a mesma marca.
- Tom: na linha da música, em JetBrains Mono na cor `chord`, num quadro com o rótulo "Tom"; o leitor de tela ouve "Tom E".
- Pauta: cinco linhas em `gold` sob os títulos, no lugar do antigo traço dourado. Títulos de página em peso 800.
- Capitular: a inicial do nome da pessoa na moldura das letras de um missal (fundo `secondary`, letra `primary`, filete `gold`), no lugar da foto, no Perfil. É desenho: o nome vem ao lado.
- Cartões de escolha: quando a opção se entende melhor vendo, o cartão inteiro (raio de 12 px) é o botão de opção, com o desenho e o nome. O escolhido tem borda `primary`, fundo `secondary` e a marca de confirmação, para a cor não ficar sozinha; as setas do teclado andam entre eles.

## Início (web)
A tela responde primeiro "qual é o meu evento?" (RF10).
- Cabeçalho compacto com a saudação e, num ministério, o papel da pessoa. O nome do espaço fica só no seletor do app. "Novo evento" é ação secundária (contorno) e "Contribuir com cifra", terciária.
- Um evento em destaque, que não se repete nas listas: o que está em andamento (o que começou por último, se houver mais de um) ou o próximo agendado. Folha de calendário com dia e mês em `primary`, título grande, data por extenso, horário, tipo e local. Em andamento, o cartão usa fundo `secondary` e borda `primary`. "Abrir modo músico" só aparece com repertório publicado.
- Os demais em andamento ficam em "Também em andamento"; depois, "Agenda a seguir" com até quatro eventos em linhas compactas e "Ver todos os eventos".
- Atalhos em grade abaixo da agenda; a partir de 1280 px, numa coluna lateral. Abaixo de 1280 px, só aparecem quando a agenda termina de carregar ou falha: à vista antes, desceriam sob o dedo e o toque abriria outro atalho (DEM-122).
- Sem eventos, o estado vazio traz "Criar evento" como ação principal para quem pode criar. Carregamento e erro são distintos do vazio.
- No Início a barra lateral não repete a lista de eventos.

## Início (app)
Como o da web (DEM-075). A folhinha, a fita e a pauta da linguagem visual valem no app todo.
- Cabeçalho com a saudação, o papel num ministério e o seletor de ministério, que no app fica no Início. Quem pode criar vê "Novo evento" (contorno) e "Contribuir com cifra" (fantasma); sem eventos, "Novo evento" sai, porque criar é a ação do estado vazio.
- O evento em destaque, que não se repete nas listas: rubrica "Próximo evento" ou "Em andamento", o título em 26 px usando a largura toda, a folhinha grande com as argolas, a data por extenso e horário, tipo e local com ícones. Em andamento, fundo `secondary`, borda `primary` de 2 px e a fita. "Abrir evento" (o leitor de tela ouve "Abrir evento" e o título) e, com repertório publicado, "Abrir modo músico".
- Depois, "Também em andamento" e "Agenda a seguir", com até quatro eventos e o link "Ver todos os eventos".
- Linha de evento, no Início, em Eventos e no calendário: a folhinha pequena, o título, horário · tipo · local e a seta. A faixa segue o momento: `primary` agora, `secondary` no que vem, `muted` no passado e no cancelado, que também tem o título riscado. A linha em andamento tem fundo `secondary`, borda `primary` e fita pequena. O leitor de tela ouve título, data, horário, tipo, local e, se for o caso, "Cancelado" ou "Em andamento"; a folhinha e a fita são desenho e ficam fora dele.
- Atalhos em grade de dois por linha, abaixo da agenda: Calendário litúrgico, Buscar músicas e Downloads, quando a área existe, e o Afinador, sempre (ADR-033). Como na web, aparecem quando a agenda termina de carregar ou falha (DEM-122).
- Sem eventos, uma folhinha em branco deste mês, "Nenhum evento agendado" e "Criar evento" como ação principal para quem pode; para os outros, "Quando a coordenação criar um evento, ele aparece aqui." Carregamento e erro são distintos do vazio.
- Pauta: cinco linhas de 1 px em `gold`, com 2 px entre elas e 44 px de largura, sob o título de toda tela, no lugar do traço dourado.

## Biblioteca (web)
A tela serve a quem sabe o que procura e a quem explora (RF06).
- A busca vem logo abaixo do título, com 56 px de altura e borda `primary`. "Contribuir com cifra" é ação secundária (contorno).
- Sem busca nem filtro: cartões de categoria (Missa em destaque, pelo contorno e pelo ícone preenchido, sem preencher o cartão, que pareceria escolhido; Resenha/Fraternidade em tom neutro, por ser de fora da liturgia), atalhos da missa por momento (só os que têm música) e por tempo litúrgico (todos, como nos resultados da Missa; somem quando não há música de missa), até cinco músicas de Missa e de Adoração em ordem alfabética, cada lista com "Ver todas", e a entrada para o acervo inteiro, paginado. Sem capas. As cores litúrgicas não diferenciam categorias, porque têm sentido próprio. Não há "recentes" nem "mais acessadas": o contrato não expõe data de publicação nem acesso.
- Com busca ou filtro, os resultados tomam o lugar da descoberta. A categoria continua nos mesmos botões do início (marcado = escolhido; escolher de novo desfaz), e na Missa também o momento (só os que têm música) e o tempo litúrgico; nada vira lista de opções. A busca aparece como filtro removível, e "Limpar filtros" fica ao lado da contagem. Cada linha traz título, artista, marcas, tom original e, a partir da segunda, a versão, que distinguem cifras de mesmo nome.
- O endereço guarda busca, categoria, momento, tempo e página (`q`, `theme`, `moment`, `season`, `page`, `view=all`). O "Voltar" do navegador e o "Voltar para Biblioteca" da música levam ao mesmo ponto. A música e o artista abertos da Biblioteca levam esse ponto no próprio endereço (`back`), também entre a música e o artista, pelo modo músico e pelo afinador; abertos diretamente ou de outra tela, como o repertório, voltam ao início da Biblioteca.

## Biblioteca (app)
Como a da web, com a descoberta e os resultados (DEM-073, aprovada no canvas "Cecília — Biblioteca do app"). O cabeçalho é o das outras telas do app, com título e pauta.
- Busca de 56 px com borda `primary` e lupa à esquerda; busca quando a pessoa para de digitar (300 ms) ou toca em "Buscar" no teclado. "Contribuir com cifra" é ação secundária (contorno).
- Descoberta: cartões de categoria, dois por linha e a Missa na linha toda; atalhos de momento e de tempo litúrgico em fileiras que rolam de lado até as bordas da tela; seleções de Missa e de Adoração num painel com linhas finas; "Ver todas as N músicas".
- Resultados: categoria, momento e tempo em fileiras que rolam de lado, com botões de ligar e desligar (o leitor de tela diz "ativado"). A busca é um filtro removível em `secondary`. "Anterior", "Página x de y" e "Próxima" numa linha; o leitor de tela ouve "Página anterior" e "Próxima página".
- Linha da música: título, artista, momento em rubrica, selo da categoria com o ícone dela e, à direita, o tom em JetBrains Mono na cor das cifras, com a versão embaixo a partir da 2ª. O leitor de tela ouve tudo numa linha só.
- A busca, os filtros e a página ficam na tela: voltar da música ou do artista cai no mesmo ponto. O voltar do Android, nos resultados, volta à descoberta; na descoberta, segue o do app.

## Evento (web)
A tela responde "o que vamos tocar e o que falta fazer?" sem espalhar botões (pedido do usuário em 14/12/2026, aprovado no canvas, linha "Evento").
- Cabeçalho: o nome do ministério em rubrica, a folhinha grande, o título em peso 800, o selo "Em andamento" quando for o caso, a data por extenso e a lista "Detalhes do evento" (horário, tipo e local, com ícones). Na missa, o dia litúrgico logo abaixo. O título tem ao menos 20rem: quando não cabe ao lado dos botões, como no celular, eles descem.
- Ações: "Abrir modo músico" é a principal e só aparece com repertório publicado; "Editar evento" em contorno; acrescentar outra data, transferir e cancelar ficam no menu "Mais ações do evento" (reticências), por serem mais raros; transferir e cancelar também não podem ser desfeitos.
- Datas (BR39): o evento com mais de uma mostra a fileira "Datas deste evento" entre o cabeçalho e a cópia offline, com uma folhinha e o horário por data. Cada uma leva à própria tela; a aberta tem fundo `secondary` e borda `primary`, e a cancelada, o horário riscado e o selo. Abaixo de 768 px a fileira rola de lado e começa na data aberta, para o repertório continuar perto. "Data adicionada." aparece ao lado do título da fileira. Com o repertório editado e não salvo, tocar em outra data pergunta antes: "Trocar de data sem salvar?". No app a pergunta é a mesma.
- Título da música no repertório: um link para o modo músico do evento, naquela música (RF46). A que só está no rascunho abre na Biblioteca, e o leitor de tela diz aonde o título leva. Com edição não salva, pergunta antes: "Sair do evento sem salvar?". "Ver na Biblioteca" fica nas reticências, entre "Mudar momento" e "Remover".
- Cópia offline numa linha só, com o ícone de nuvem: o estado e a ação ("Baixar para tocar sem internet").
- Em andamento, quem coordena vê um aviso em fundo `secondary` com borda `primary` e fita pequena: "Acontecendo desde 10:00…" e "Finalizar evento".
- Repertório: título, o selo da publicação ("Publicado: revisão N", com marca de confirmação) e, se o rascunho mudou, "Alterações não publicadas"; um só botão "Exportar", que oferece rascunho ou publicado e depois, num diálogo, o PDF e o PowerPoint, cada um com "Com cifra" e "Somente letra" (ADR-045). Com mais de uma data, uma linha sob o título diz que o repertório é o mesmo em todas e, a quem edita, que a mudança vale para todas.
- Na missa, as músicas ficam sob o momento do rito, em rubrica; momento sem música mostra "Adicionar música em {momento}" no lugar dele, e momento com música tem um "+" para outra. Músicas sem momento ficam no fim, em "Sem momento". Ensaio, louvor e resenha seguem como lista numerada; o retiro mantém os momentos de nome livre.
- Cada música: número em dois dígitos (mono, rubrica), título e artista, "Ouvir" (abre YouTube ou Spotify; não aparece sem link), o tom compacto e as reticências com Subir, Descer, Repetir, Mudar momento (só na missa) e Remover. Subir e descer valem dentro do momento.
- Barra de publicação no fim, presa ao pé da tela no celular: o estado do rascunho e o que os músicos veem ("Os músicos ainda veem a revisão 1."), "Salvar rascunho" e "Publicar repertório".
- Quem só lê vê a revisão publicada no mesmo agrupamento, com o tom e "Ouvir".
- Menus de ações: botão com `aria-expanded`, itens como botões de 44 px no toque (36 px no desktop), fecham com Esc, toque fora ou escolha e devolvem o foco ao botão, também quando a escolha abre uma janela e ela é fechada; perto do fim da tela abrem para cima. Nunca passam das bordas laterais: ficam a pelo menos 8 px delas. O nome acessível de cada item diz a música ("Remover Envio").

## Evento (app)
Como o da web (DEM-076 e DEM-077).
- Cabeçalho: o nome do ministério em rubrica e o título no topo, como nas outras telas; abaixo, a folhinha grande (em branco no cancelado), os selos "Em andamento" ou "Cancelado", a data por extenso e horário, tipo, local e repetição, com ícones. Na missa, o dia litúrgico logo depois.
- Ações numa linha: "Abrir modo músico" é a principal e só aparece com repertório publicado; "Editar evento" em contorno; as reticências "Mais ações do evento" abrem uma folha inferior com mudar e encerrar a repetição, adicionar outra data, transferir e cancelar (em vermelho). O leitor de tela diz se a folha está aberta. Adicionar data e transferir abrem um painel logo abaixo das ações, e o leitor de tela vai ao título dele; cancelar e encerrar a repetição pedem confirmação.
- Datas (BR39): cada data da fileira tem a folhinha pequena e o horário; "Data adicionada." fica ao lado do título da fileira.
- Título da música no repertório: leva ao modo músico do evento, naquela música (RF46), como na web. As reticências trazem "Ver na Biblioteca".
- Cópia offline numa linha, com a nuvem: "Repertório ainda não baixado neste aparelho." e "Baixar para tocar sem internet".
- Em andamento, quem coordena vê o aviso com fundo `secondary`, borda `primary` e fita pequena: "Acontecendo desde 10:00…" e "Finalizar evento".

- Repertório (DEM-077): título, o selo da publicação e, se o rascunho mudou, "Alterações não publicadas"; um só botão "Exportar", que abre as fontes (rascunho ou publicado) numa folha e depois pergunta o arquivo (PDF ou PowerPoint) e o conteúdo, em dois alertas, porque o do Android mostra no máximo três botões (ADR-045). Na missa, as músicas ficam sob a rubrica do momento, num painel com filetes; momento sem música mostra "Adicionar música em {momento}", e o com música tem um "+" com o mesmo nome. Fora da missa, lista numerada; o retiro mantém os momentos de nome livre.
- Cada música: número em dois dígitos (mono, rubrica, fora do leitor de tela), título e artista, "Ouvir" (uma folha com os serviços; não aparece sem link), o tom e as reticências "Mais ações de {música}" com Subir, Descer, Repetir, Mudar momento (só na missa, numa folha com os momentos) e Remover. Subir e descer valem dentro do momento; o leitor de tela ouve o nome da música em cada ação ("Remover Envio").
- Barra de publicação presa ao pé da tela, fora da rolagem: o estado do rascunho e o que os músicos veem ("Os músicos ainda veem a revisão 1."), "Salvar rascunho" e "Publicar repertório". Os avisos de salvar e publicar aparecem logo abaixo dela.
- Quem só lê vê a revisão publicada no mesmo agrupamento, com o número, "Ouvir" e o tom.

## Indicar o Cecília

No Perfil da web e do app, antes de sair da conta, e na apresentação pública, após as opções de acesso, exibir o endereço selecionável da apresentação e as ações de copiar a mensagem e de copiar só o link. Oferecer compartilhamento nativo onde houver suporte. Explicar que a indicação não libera acesso ao ministério nem aos repertórios. Confirmar a cópia e permitir a seleção manual em caso de falha. Cancelar o compartilhamento não deve gerar alerta.

## Perfil (app)
Como o da web (DEM-078), na ordem da web abaixo de 1024 px.
- Cabeçalho: "Perfil" em rubrica, a capitular ao lado do nome, que é o título da tela, e do e-mail; os selos "Moderação" e "Administração" embaixo, lidos juntos como "Papéis na Cecília: …".
- "Mais seções" logo depois, com o que as abas não trazem: Calendário, Downloads, Afinador, Apoiar o Cecília e, para quem modera, Moderação. Cada linha tem o ícone num quadro `secondary` e a seta.
- "Sua conta": "Meus ministérios", com o papel, os membros e "Em uso". A aba Ministério mostra o ministério em uso, então tocar num ministério passa a usá-lo e abre a aba; o leitor de tela avisa ("Passa a usar este ministério no app."). "Como você entra", uma linha por meio, com a situação e "Conectar", "Criar senha" ou "Trocar senha".
- Nenhum formulário fica aberto: cada ação abre uma folha inferior. "Trocar senha" envia ali mesmo o link para o e-mail da conta, porque a recuperação do app só abre sem sessão. Ao fechar a folha, o que foi digitado é esquecido; quando dá certo, o aviso aparece sob a lista.
- "Neste aparelho": o tema em três cartões com o pedaço de página nas cores reais do claro e do escuro, e as cores em quatro cartões com a folhinha na faixa de cada paleta, no modo em uso. Os cartões são botões de opção. Na demonstração, as ferramentas dela ficam aqui.
- "Sair da conta" em contorno, com o ícone, e "Excluir minha conta" por último, em texto na cor de erro. A folha diz o que acontece agora, o que é apagado em 15 dias e o que fica, e como desistir; a senha só é pedida a quem tem uma, e "Voltar" fecha.
- "Mostrar acordes" sai do Perfil: as escolhas de leitura ficam no modo músico, onde são usadas.

## Perfil (web)
A tela separa o que é da conta do que é deste aparelho (pedido do usuário em 15/12/2026, aprovado no canvas, linha "Perfil").
- Cabeçalho: "Perfil" em rubrica, a capitular, o nome como título da página, o e-mail e, para quem tem, os selos "Moderação" e "Administração".
- "Sua conta" acompanha a pessoa onde ela entrar. "Meus ministérios" traz o papel, o número de membros e o selo "Em uso", e cada linha leva ao ministério; "Meu espaço" diz que só ela vê o que está ali. "Como você entra" tem uma linha por meio, Google e "E-mail e senha", com a situação e o que dá para fazer: "Conectar", "Criar senha" ou "Trocar senha", que abre a recuperação por e-mail.
- "Notificações", também em "Sua conta" (BR44, DEM-072), traz os dois avisos. A frase sob o título diz que as escolhas valem para a conta, em todos os aparelhos onde os avisos estiverem ativados. Cada aviso é um grupo com o ícone no quadro `secondary`, o nome e um interruptor, e a linha inteira liga e desliga. "Lembrar de publicar o repertório" diz embaixo o que faz; ligado, mostra "Começar a lembrar" e "Repetir", lado a lado quando cabem. "Avisar antes do início", ligado, mostra "Quando avisar". As listas só têm as opções da regra.
- A escolha vale na hora, sem botão de salvar. Sob o painel aparece "Salvando…" e depois "Escolha salva na sua conta.", na cor de sucesso. Se o salvamento falhar, inclusive sem rede, a tela volta ao que se sabe que o servidor tem, lê de novo e mostra o erro (`role="alert"`). Quando isso tira da tela a escolha em foco, o foco volta ao interruptor. O lugar do anúncio (`role="status"`) está sempre na tela, vazio quando não há o que dizer. Enquanto lê, o esqueleto; se a leitura falhar, o aviso com "Tentar de novo".
- O interruptor da web é um campo de marcar com papel de interruptor (`role="switch"`), desenhado com os tokens: trilho `input` desligado e `primary` ligado, botão `card` e `primaryForeground`, pares já conferidos no contraste. O leitor de tela ouve "ligado" ou "desligado". No alto contraste do sistema, os fundos somem, e volta a caixa do navegador.
- "Avisos neste navegador" abre a parte "Neste aparelho" (BR45), separado das escolhas da conta: um painel com a situação (sino tocando na cor de sucesso, ou sino cortado) e um botão só, "Ativar neste navegador" ou "Desativar neste navegador". O foco fica no botão, que muda de nome. O site bloqueado mostra de saída como liberar, em `notice-warning`; uma tentativa que falha, em `notice-danger` com `role="alert"`. O navegador sem suporte só mostra a explicação, sem botão.
- "Neste aparelho" reúne o que fica guardado nele: o tema, com um pedaço de página nas cores reais do claro e do escuro, e as cores, com uma folhinha na faixa de cada paleta, no modo em que a página está.
- Nenhum formulário fica aberto na tela. Conectar o Google e criar a senha abrem um diálogo, e só então o botão do Google é carregado. Ao desistir, o foco volta ao botão que abriu o diálogo; quando dá certo, esse botão sai da tela, e o foco vai para o aviso.
- A partir de 1024 px, as demais seções e sair da conta estão na barra lateral, e o Perfil não os repete. Abaixo disso, "Mais seções" vem logo depois do cabeçalho, com o que a barra inferior não traz, e "Sair da conta" fica no fim.
- "Excluir minha conta" é o último item, um link na cor de erro. O diálogo diz o que acontece agora, o que é apagado em 15 dias e o que fica no ministério, e como desistir. A senha só é pedida a quem tem uma; sem ela, o foco começa em "Voltar", para um Enter a mais não excluir a conta.
- As escolhas de leitura da cifra ficam só no modo músico, onde são usadas (pedido do usuário).
- O botão do Google fica num trecho de esquema claro em qualquer modo: com o esquema escuro em volta, o navegador pintaria um fundo branco atrás dele.

## Data e horário
Ninguém digita data nem horário de evento. Na web valem os seletores do navegador. No app, o campo abre uma folha inferior: calendário do mês para a data (o término do retiro não oferece dias anteriores ao início) e grade de horas e minutos, de cinco em cinco, para o horário. São componentes próprios, sem biblioteca, para seguirem a paleta e o modo escolhidos.

No evento novo, "Adicionar outra data" abre um cartão "2ª data" com os mesmos campos e os horários da anterior já preenchidos (BR39). Na web, o foco vai para a data nova e, ao remover um cartão, volta para o botão. O erro aparece no campo da data que o tem. Na missa, o dia litúrgico aparece para cada data escolhida, sob o dia dela. Na edição, um aviso diz o que muda em todas as datas e o que é só da aberta. No app, o leitor de tela ouve a data antes do campo ("2ª data, Horário: 10:00"), e a tela do evento mostra as datas numa faixa de botões que rola de lado, com dia, mês, dia da semana e horário.

## Cifra e modo músico
A linha quebra só entre palavras, e o acorde fica sobre a sílaba. O modo músico não tem navegação global e usa claro ou escuro próprio, escuro por padrão, na paleta escolhida (na web, a página atrás do palco segue o mesmo claro ou escuro): leiaute de 16/12/2026, para a cifra ter a tela: em cima, sair, posição e momento, afinador e "Ajustes de leitura" (engrenagem: um "Aa" parecia mudar só o tamanho da letra, DEM-097), e na web também tema e tela cheia; embaixo, uma linha só com anterior, tom, "Rolar" e próxima (na web larga, também tamanho da letra, velocidade e "Modo foco"). Os ajustes de leitura (folha inferior no app, painel abaixo do botão na web) trazem tamanho da letra (14 a 32 px), velocidade da rolagem, os interruptores de acordes, desenhos, riffs e Modo ensaio, o tema do palco (app) e "Entrar no modo foco". No modo foco só a cifra e a posição ficam na tela, com "Rolar"/"Pausar" e "Mostrar controles" flutuando no canto de baixo. Posição no repertório e momento litúrgico ficam sempre visíveis. Numa playlist (BR35) não há momento: o título mostra a etiqueta "Playlist" e o nome dela, o tom pessoal volta ao tom original da música e a saída leva à tela da playlist. Mostra se a leitura vem de cópia baixada e qual a revisão. O interruptor Modo ensaio fica nos ajustes de leitura, junto de "Mostrar acordes"; ligado, as ações "Abrir no YouTube" e "Abrir no Spotify" da música aparecem sob o título, também no modo foco. Fora do modo músico (música e moderação) essas ações ficam sempre visíveis, como botões de contorno; no repertório ficam atrás de um só "Ouvir" por música; música sem link não mostra nada. A confirmação de links salvos precisa ficar à vista mesmo quando os botões surgem acima: na web a página rola até ela; no app ela aparece numa faixa fixa no rodapé, fora da rolagem. A confirmação de rascunho salvo e de repertório publicado usa a mesma faixa no app. Suportar safe areas e paisagem em tablet.

Momentos no modo músico (BR82, 30/12/2026): com mais de um momento, a posição no cabeçalho é um botão com seta para baixo e abre "Escolher o que tocar" (painel na web, folha inferior no app): "Todo o repertório" e, sob a rubrica "Só um momento", os momentos com a contagem de músicas; o da música em tela mostra as músicas dele. Na última música do momento, "Próxima" vira "Próximo momento", com outro ícone e sem o fundo principal, e a linha "A seguir: …" aparece acima da barra. No modo foco a posição volta a ser só texto. No evento, "Tocar momento" (contorno, nota musical) fica no cabeçalho do momento; no celular, numa linha própria. Quem só lê vê o repertório de retiro agrupado por momento, como o da missa.

Palco compacto da web (proposta aprovada pelo usuário em 30/12/2026; o app ainda segue o leiaute de 16/12/2026): a cifra começa perto do topo. No cabeçalho, numa linha, sair, posição e momento, lápis do lembrete particular, afinador e "Ajustes de leitura", que passa a guardar também tema e tela cheia. O título tem ao lado o selo do capotraste em uso ("Capo 2") ou o baixo escolhido. Depois, as anotações recolhidas e a linha "Desenhos dos acordes". Na barra, o botão "Tom", com o tom em uso e o fundo de tom alterado quando ele é pessoal, abre um painel que não escurece a cifra, com tom, capotraste, "Dar o tom" e "Tom para a minha voz". O painel do lembrete desce do cabeçalho, para o teclado não o cobrir. O nome do evento e a revisão vão para depois da cifra; os selos da cópia baixada continuam em cima. Com o celular deitado (até 500 px de altura), a barra vira uma coluna de 88 px à direita, com a próxima música embaixo, perto do polegar.

Os desenhos dos acordes ficam acima da cifra, numa faixa que rola na horizontal sem alargar a página (BR31): nome do acorde em JetBrains Mono negrito na cor de acorde da paleta; seis cordas e cinco casas em traço fino na cor secundária do texto; nut grosso quando o desenho começa na primeira casa, senão o número da casa inicial à esquerda; dedos como círculos na cor do texto com o número do dedo na cor do fundo; pestana como barra arredondada; embaixo, × para corda abafada, ● para a corda do baixo e ○ para as demais que soam. O nome sobre o desenho fica escondido do leitor de tela, que lê a descrição completa do desenho. O acorde com outras formas traz embaixo "Forma 1/5", em 12 px na cor secundária, e o desenho inteiro é a área de toque para a seguinte (BR86). No modo músico, o interruptor "Mostrar desenhos dos acordes" fica nos ajustes de leitura, junto de "Mostrar acordes".

No modo músico, "Mostrar riffs e dedilhados" fica depois de "Mostrar desenhos dos acordes" (BR37). Desligado, a cifra fecha o espaço onde estava a tablatura, sem linhas em branco repetidas.

No Modo Baixo (BR68), a nota do baixo fica na cor de acorde, em negrito e sublinhada, e o resto do acorde em peso normal na cor secundária do texto: a diferença não depende só da cor. Os desenhos usam o mesmo braço dos do violão, com 4 ou 5 cordas nomeadas embaixo. Cada nota é um círculo com o grau ("T", 3, 5, 8), cheio na nota que o baixo toca e vazado nas outras; a corda solta fica acima do nut. Uma legenda curta vem abaixo da faixa. "Instrumento" fica nos ajustes de leitura, antes de "Mostrar".

As anotações da equipe (BR71) ficam entre os controles e a cifra, com filete à esquerda. A da função da pessoa vem primeiro, com o rótulo "Para você" e filete mais largo: o destaque não depende só da cor. O lembrete particular (BR72) vem logo abaixo. No modo foco, os textos continuam e os botões somem.

A rolagem automática (BR38) fica nos controles de baixo, depois de "Mostrar riffs e dedilhados". Na web é o botão "Rolagem automática" com o ícone de tocar, de contorno; ligado, passa a preenchido com o ícone de pausa e `aria-pressed`. No app é um interruptor como os demais. Ao lado ficam − e + ("Rolagem mais lenta", "Rolagem mais rápida"), que se desativam no limite, e "Velocidade 3 de 5", anunciado ao mudar. A cifra anda sem saltos, um pixel inteiro por vez, e a rolagem não anima a entrada nem a parada.

O repertório compartilhado (BR40) usa as peças que já existem. Na tela do evento, depois do repertório, a seção "Compartilhar o repertório" mostra quantos links estão ativos, "Gerar link" (contorno, com o ícone de corrente) e "Parar de compartilhar", que pede confirmação. O link novo aparece num campo só de leitura, com os destinos do convite e da música (copiar a mensagem, copiar o link, WhatsApp, Telegram, Instagram) e o aviso de que só aparece agora. A página do link usa o cabeçalho de página: o rótulo "Repertório compartilhado", o nome do evento e "Compartilhado por …". Abaixo vêm o tipo e a data, o botão principal "Tocar no modo músico" e a lista numerada das músicas, com o momento em rubrica e o tom em monoespaçada. Por fim, "Usar este repertório", com "Criar evento com este repertório" e "Salvar como playlist", em contorno. No modo músico, o selo "Compartilhado" fica no lugar do selo da cópia.

### Uso

A área "Uso" (BR57) abre com quantos ministérios publicam com regularidade. Os gráficos vêm em três perguntas: "Os ministérios voltam?", "Chega gente nova?" e "As equipes crescem?". Cada cartão tem um gráfico de barras de uma só contagem, na cor primária da paleta, com eixo próprio em números inteiros, linhas finas e uma data a cada quatro semanas. Sob o título fica a comparação das médias, que dá lugar ao número da semana quando se aponta ou toca uma barra. A semana em andamento tem a mesma cor a 45%. Sem registro, não há barra, e o cartão diz desde quando há. As barras são componentes comuns, sem biblioteca de gráficos. O leitor de tela ouve um resumo, e os números ficam na tabela (web) ou na lista (app) ao fim da tela.

### Apresentação pública

Página `/about` (BR56), na paleta Cecília e sem a navegação do app. Em cima, o painel da marca com o título, Criar conta e Já tenho conta; o medalhão aparece a partir de 1024 px. Depois, as funcionalidades em lista com ícone, os três passos em cartões e as perguntas. A imagem da prévia dos links, de 1200 × 630, sai de [opengraph-image.svg](assets/opengraph-image.svg), adaptada da arte de destaque da Google Play.

O atalho “Ver tutoriais” no painel da marca leva a `/about#ajuda`. Depois de “Como funciona”, cada tutorial abre com toque ou teclado em um controle nativo de expansão. Os passos numerados e a dica ficam em uma coluna, sem exigir sessão ou JavaScript.

Depois dos tutoriais, “Guias para músicos” reúne três links em cartões. Cada guia usa o cabeçalho da marca com volta à apresentação e aos tutoriais, texto em uma coluna, uma ação para praticar e links para os outros dois guias. O conteúdo é editorial e não consulta a Biblioteca.

## Calculadora pública de capotraste

Em `/capotraste`, três seletores nativos controlam o tom que soa, a casa e as formas. A casa e as formas se atualizam mutuamente, mantendo o tom. O painel de resultado anuncia a posição e os dois tons. As sugestões de formas abertas vão até a 7ª casa, como no repertório. A seleção manual chega à 12ª casa com aviso de oitava.

## Transpositor público

Em `/transpositor`, usar o painel da marca com volta à apresentação e link para o guia. O aviso de processamento local precede a cifra. Original e resultado usam fonte monoespaçada, preservam as quebras de linha e permitem rolagem horizontal dentro do campo. Em telas estreitas, os controles ficam entre os dois campos. Anunciar a variação em semitons e o resultado da cópia. “Voltar ao original” restaura o tom e “Limpar” apaga os dois campos.

## Afinador
Página pública `/tuner` (ADR-033), sem a navegação do app e com "Voltar" para onde foi aberta: o modo músico volta à mesma música, online ou pelas cópias do aparelho, e a tela das cópias volta a ela. Em cima, o título e o aviso de privacidade. Depois, Instrumento (violão e guitarra, baixo de 4 e de 5 cordas, cavaquinho, ukulele, violino e cromático) e Lá de referência (430 a 450 Hz, 440 Hz de início, lembrado no aparelho), lado a lado a partir de 640 px.
- Leitura num cartão com um brilho suave da cor `primary` no alto (redesenho de 16/12/2026, pedido do usuário): um mostrador em arco de 180°, de −50 a +50 cents, com traços de 5 em 5 cents (mais longos no centro, nos quartos e nas pontas), ♭ e ♯ nas pontas e a faixa de afinado (±5 cents) em `success` no alto do arco. Um marcador redondo corre pelo arco (movimento de 120 ms, nenhum com movimento reduzido; no app ele salta de leitura em leitura). No vão do arco, a nota grande em JetBrains Mono e o desvio com sinal ("−32 cents"); embaixo, a ação em texto e forma, numa linha de altura fixa. Seta para cima com "Aperte a corda", seta para baixo com "Afrouxe a corda", marca com "Afinado"; no cromático, "Abaixo da nota" e "Acima da nota". Desafinado usa o fundo de `keyChanged`; afinado deixa a nota, o marcador e a faixa em `success`, com brilho. A cor nunca fica sozinha. A geometria do mostrador (`dialAngle`, `dialTicks`, `dialPoint`) é a mesma na web e no app, no `app-core`.
- Quando o som para, a última leitura fica esmaecida, com o selo "Sem som". À espera, "Toque uma corda" ou "Toque uma nota".
- Cordas no mesmo cartão, abaixo da leitura: cravelhas redondas de 56 px (55 no app), em JetBrains Mono, centradas, lidas por extenso ("E2, Mi 2"). A corda que o afinador reconheceu ganha anel grosso `primary` e um ponto embaixo (`aria-current`); a fixada pelo toque fica preenchida com `primary` e um alfinete (`aria-pressed`). Tocar de novo solta.
- Leitor de tela: região viva educada com nota, desvio e ação, no máximo uma vez a cada 1,5 s e só quando a nota ou a ação mudam. O ponteiro fica escondido, porque o texto já diz tudo.
- Falha do microfone em aviso (`role="alert"`): o texto da falha; na recusa, como liberar o microfone no navegador; e o botão quando há saída ("Permitir microfone", "Tentar de novo", "Começar a afinar").
- A tela fica acesa só enquanto escuta (Screen Wake Lock, quando o navegador tem). O ponteiro segue a preferência de movimento reduzido.
- Os estados da leitura estão na página `/design-system`, que passa pelo axe nas cinco larguras e nos dois modos.
- No app: uma tela fora das abas, com "Voltar" no topo. Ela abre pelo Início; pelo modo músico, com o ícone de ondas sonoras na barra de cima, fora do modo foco; e pelas cópias sem rede. O instrumento e o Lá de referência abrem numa folha inferior. Cada corda é um botão de alternância de pelo menos 44 × 66 pt: a que o afinador mede fica selecionada, com borda grossa `primary`; a fixada fica marcada, com fundo `secondary` e alfinete, como os botões selecionados do app. O leitor de tela lê a leitura num só elemento e fala cada anúncio por `AccessibilityInfo`. O papel de alerta fica no texto da falha. Com o microfone bloqueado, aparece também "Abrir configurações". A nota cresce com a fonte do sistema até 1,5 vez.

## Ainda não recebido
Os artboards de referência (`design/reference/`) não estão no repositório; telas, textos e medidas que dependem deles foram definidos a partir do kit e deste documento.

Componentes: Button, Input, Select, Dialog, EventCard, SongRow, KeySelector, ChordSheet, SetlistEditor, LiturgicalMoment, DownloadStatus, EmptyState, ErrorState, PermissionGate (apenas UX), Skeleton. Estados normal, foco, desabilitado, carregando, erro e offline. Testar leitores de tela e contraste.

Formulários: o erro fica sob o campo, ligado a ele por `aria-describedby` e marcado com `aria-invalid`. O envio recusado leva o foco ao primeiro campo inválido, e o leitor de tela lê o rótulo e o erro. Campo vazio pede o dado ("Informe o e-mail."); a regra de tamanho da senha fica na dica e não se repete como erro de campo vazio. A recusa do servidor ao entrar continua genérica, sem dizer se a conta existe; a recuperação de senha diz quando não há conta com o e-mail (22/12/2026). Na web, até o React assumir a página, os campos de texto ficam somente leitura e o botão de envio não envia, sem mudar de aparência: o que se digitasse nesse intervalo sumiria, e o envio recarregaria a página vazia.

Escolha de música do repertório: o título repetido na lista leva o artista ao nome do botão "Escolher". Com o mesmo título e artista, a linha "Versão n · tom X" aparece sob o artista e entra no nome; se nem isso as separa, ou a lista não os traz (as sugestões), entram a posição ("opção 1 de 2") e "Ver prévia", que abre a cifra na própria lista. Filtro de eventos sem resultado diz o que filtrou e oferece "Limpar filtro"; o estado vazio geral fica para quando não há nada.

No app vale o mesmo (DEM-074). O erro é a dica do campo, lida com o rótulo. O envio recusado leva o teclado ao primeiro campo de digitar com erro; se o primeiro for um botão de escolha, como data e horário, leva o leitor de tela até ele. Na repetição e nas outras datas do evento novo, o foco não salta para um campo depois delas. Em "Ver prévia", o leitor de tela diz se a prévia está aberta; ela rola dentro de uma caixa de até 256 px. "Limpar filtro" devolve o leitor de tela ao filtro de tipo.

Todo campo de senha começa escondido e tem um botão "Mostrar"/"Ocultar" próprio; à mostra, o teclado não capitaliza nem corrige. Criar conta e redefinir senha pedem a senha duas vezes, e a diferença é apontada no segundo campo antes de chamar a API.

Telas: login/cadastro/recuperação; playlists (lista e detalhe); criar ou entrar em ministério; dashboard; ministérios/membros/convites/permissões; eventos/lista/detalhe/editor; calendário; catálogo/busca/página do artista/detalhe da música/contribuição; editor ChordPro; repertório e sugestões; modo músico; downloads; perfil/planos; moderação web e mobile.

Fluxo principal: login → ministério → evento → calendário/modelo → sugestões/busca → repertório → tom → publicar → baixar → modo músico offline. Fluxos alternativos: convite revogado, sem permissão, catálogo vazio, download interrompido, revisão nova, conteúdo retirado.

Ao enviar uma música nova, a Cecília abre sua ficha e indica que o envio aguarda moderação.
Na gestão do ministério, gerar convite mostra o andamento e bloqueia novas tentativas até o
fim da solicitação. O link fica na própria tela para compartilhar, e uma nota diz que ele serve
para várias pessoas e não vence. Cada convite da lista mostra quando foi criado. Mudanças de papel e
permissões, remoção de membro e revogação de convite recebem uma confirmação visível.

O convite aberto, por link ou por código, é uma decisão (BR49): a frase com o nome do ministério
(`role="status"`), o papel abaixo dela, "Entrar no ministério" como ação principal e "Agora não"
em contorno. Quem já participa vê só "Abrir o ministério". A falha aparece acima dos botões, e o
convite continua na tela para tentar de novo.

## Revisão de experiência (20/12/2026)
- Acesso (entrar, criar conta, recuperar senha) sempre na paleta Cecília: a escolhida vale depois de entrar. Recuperar senha diz o que será enviado, por quanto tempo o link vale e, enviado, manda conferir a caixa de entrada.
- Cabeçalho de página: a pauta fica com o título; quando as ações descem de linha, não vão parar acima dela.
- Calendário: hoje com o número num círculo na cor da paleta e "Ir para hoje" ao lado do mês. O aviso do calendário calculado é uma linha ("Calculado e ainda não revisado · Por quê?") que abre o detalhe.
- Modo músico: o capotraste fica sob o título, para cada músico na sua leitura (vale sobre o do repertório só para ele). Ler do servidor não tem selo; a cópia baixada, sim. A faixa de desenhos some nas bordas onde ainda há desenhos para rolar.
- Minha extensão (`/vocal/span`): um cartão antes das trilhas mostra "Lá 2 a Mi 4" ou "Descubra em um minuto". Medir tem duas partes, cada uma com a nota do momento em destaque, a extrema até ali e um botão que só libera depois de uma nota segurada; depois, as duas notas ficam em campos para conferir antes de guardar.
- Treino vocal: o passo espera "Começar"; a rotina aparece em rubrica acima do passo.
- Tom para a minha voz (BR54): botão com contorno depois de "Dar o tom"; abre um diálogo na web e uma folha inferior no app. Mostra como fica hoje e até três tons, cada um com as notas e o capotraste. Sem extensão, leva a "Minha extensão"; sem as notas da melodia, pede as duas.
- Metrônomo (BR55): tela própria com o mesmo quadro do afinador. As batidas são círculos com contorno no destaque da paleta; a que soa se enche, e a primeira, com acento, é maior. O número do andamento é o maior texto da tela, com passos de 1 e de 10. O leitor de tela ouve o andamento por extenso quando ele muda; a batida fica só no som.
- Dar o tom (BR53): botão com contorno ao lado do capotraste no modo músico, "Dar o tom", que vira "Parar" enquanto soa. O leitor de tela ouve o tom por extenso, "Dar o tom de Lá maior". Some no modo foco.
- Playlist: tocar a partir de uma música é um botão com ícone, com o nome da música só para o leitor de tela.
- Biblioteca: a Missa se destaca pelo contorno e pelo ícone, sem preencher o cartão.
- Segunda rodada (20/12/2026): "Criar evento com esta playlist" só para quem cria eventos no ministério em uso; atalhos do Início numa linha a partir de 640 px; evento encerrado não oferece baixar o repertório; "Ir para hoje" só fora de hoje e o aviso do calendário calculado uma vez por página; o filtro de tipo de evento só com mais de um tipo.
- Contas (20/12/2026): a confirmação da exclusão fica na paleta Cecília, com a marca, sem "Como pedir" e com "Ir para o início". O botão do Google diz "Continuar com o Google" também no cadastro (com "signup_with", o Google mostrava "Fazer login como …"). O tour do Início é de cada conta: num aparelho compartilhado, a conta nova também o vê; a apresentação inicial continua do aparelho, porque vem antes de existir conta.
- Página do artista (26/12/2026): a busca e os botões de categoria, momento e tempo da Biblioteca, só com as músicas do artista. Com busca ou filtro, aparecem a contagem e "Limpar filtros". Na web, o endereço os guarda. Com uma música só, não há filtros.
- Versões da música (27/12/2026): o campo "Versões", abaixo do cabeçalho, mostra a que está aberta e abre a lista: diálogo na web, folha inferior no app. Cada linha diz artista, o que a versão traz e o tom; a principal vem primeiro. Em "Só a letra" somem o tom, o capotraste e os desenhos. O selo "Versão", "Versão simplificada" ou "Versão riff" vem antes do momento e das categorias; a principal não tem selo. A contagem de correções da cifra passa a se chamar "revisão".
- Biblioteca (20/12/2026): com texto buscado, um controle segmentado "Tudo · Músicas · Artistas", cada opção com o total, abaixo da busca. Em "Tudo", "Artistas" e "Músicas" têm títulos próprios; o artista tem um microfone num quadrado, para não se confundir com a música. A categoria some em "Artistas", porque é das músicas.
