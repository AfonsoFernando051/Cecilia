# Requisitos de software — v1.0
Todos os RF abaixo são do lançamento, exceto onde indicado. Critérios são verificáveis; metas de desempenho são propostas.

| ID | Requisito funcional | Critério de aceite |
|---|---|---|
| RF01 | Cadastro, login, recuperação e logout; também com Google (web, Android e iOS), que pode ser vinculado a uma conta existente. A conta criada pelo Google cria uma senha no Perfil, confirmando com o Google, e passa a entrar também com o e-mail dela e essa senha (ADR-038) | Usuário autenticado acessa sua conta; sessão inválida não acessa API protegida |
| RF02 | Criar e alternar ministérios | Usuário cria um ministério informando só o nome, participa de dois e alterna sem misturar dados. Toda conta nova já abre no espaço pessoal (“Meu espaço”), sem escolha obrigatória; criar ou entrar em ministério fica na área “Ministério” (BR20) |
| RF03 | Convites por link de grupo, com confirmação e revogação | O mesmo link serve para várias pessoas, e cada uma só entra depois de confirmar; revogado, ou anterior à saída da pessoa, falha (BR13, BR49) |
| RF04 | Permissões configuráveis | Administrador concede ou retira capacidades; API aplica mudança |
| RF05 | Catálogo público autenticado | Qualquer usuário cadastrado pesquisa cifras publicadas sem integrar ministério |
| RF06 | Pesquisa e filtros | Busca por título, artista e categoria litúrgica, inclusive Resenha/Fraternidade, que não aparece em nenhuma outra categoria (BR29); resultados paginados, primeiro a palavra inteira (no começo, depois em outro lugar), depois a palavra que só começa pelo termo ("senhor" em "senhora") e, por último, o termo dentro de uma palavra ("senhor" em "monsenhor"). Artistas aparecem só quando uma palavra do nome começa pelo termo. Com texto buscado, a pessoa escolhe ver músicas e artistas juntos ("Tudo": até três artistas acima das músicas, com "Ver os N artistas"), só as músicas ou só os artistas, cada opção com o total; a escolha vai no endereço (`in=songs|artists`) e volta a "Tudo" quando a busca é apagada. O artista aparece como resultado da busca e tem página com as suas músicas publicadas, aberta também pelo nome na tela da música, com busca e com os mesmos filtros de categoria, momento e tempo |
| RF07 | Cadastro e edição ChordPro | Editor valida sintaxe, mostra prévia e permite propor correções de artistas sem alterar a versão anterior |
| RF08 | Moderação e direitos | Submissão não aparece no catálogo antes de aprovação pela moderação, inclusive de quem a enviou (BR22) |
| RF09 | Denúncia e retirada | Moderador retira publicação e impede novos downloads |
| RF10 | Eventos | Criar, editar, transferir, cancelar e consultar eventos com tipo, data, fuso e local; o campo “Local” sugere os locais já usados pelo ministério e aceita um novo. Uma transferência autorizada mantém o ID e o repertório e muda a lista em que o evento aparece |
| RF11 | Estrutura litúrgica | Missa recebe modelo editável; ensaio, louvor/adoração, resenha/fraternidade e novena recebem lista livre, a resenha só com músicas da categoria Resenha/Fraternidade (BR30) e a novena com todas, nos nove dias como datas do mesmo evento (BR41); retiro tem momentos com nome livre, cada um com várias músicas |
| RF12 | Calendário litúrgico | Exibe celebração, tempo e cor conforme data, região e fonte versionada. Nos eventos, só a missa mostra o dia litúrgico (BR32) |
| RF13 | Sugestões musicais | Recomenda somente cifras publicadas adequadas ao momento e contexto; explica motivo e permite escolha manual |
| RF14 | Repertório ordenado | Adicionar, remover, repetir e reordenar itens; ordem persistida |
| RF15 | Tom e capotraste por item | Salvar no rascunho e publicar o tom e o capotraste de cada ocorrência na web e no mobile, preservando a música original, as outras ocorrências e os demais eventos |
| RF16 | Publicação do repertório | Membros autorizados veem revisão publicada; rascunho não substitui publicação |
| RF17 | Modo músico | Navegar entre itens, ajustar fonte, tema e visibilidade de acordes |
| RF18 | Transposição | Preserva sufixos, transpõe baixos invertidos e mantém letra intacta |
| RF19 | Preferências pessoais | Tom pessoal não altera tom compartilhado; restaurar tom do evento |
| RF20 | Download offline | Baixa revisão completa e informa sucesso, erro, espaço e última sincronização |
| RF21 | Leitura offline | Após reiniciar sem rede, abre repertório baixado, navega e transpõe localmente |
| RF22 | Reconexão | Detecta revisão nova, atualiza atomicamente e mantém última cópia válida em caso de falha |
| RF23 | Gestão local | Usuário remove downloads; logout limpa dados privados da conta |
| RF24 | Planos e direitos | API diferencia direitos free/premium sem confiar no cliente; hoje toda conta está no gratuito, com tudo liberado, e a tela de Planos mostra isso (BR47, BR48); cobrança real pendente |
| RF25 | Administração de catálogo | Moderador revisa versões, evidências e denúncias com auditoria |
| RF26 | Privacidade | Usuário solicita exclusão de conta; tratamento e retenção documentados |
| RF27 | Links da música e Modo ensaio | Quem envia a música ou a moderação informa os links; a pessoa ouve no YouTube ou no Spotify pela Biblioteca, pelo editor de repertório e, com o Modo ensaio ligado, pelo modo músico; sem rede, a cifra continua utilizável (BR19) |
| RF28 | Administração de papéis | Administrador da plataforma busca contas e concede ou retira moderação e administração; os demais recebem 403; o último administrador não pode ser removido (BR24) |
| RF30 | Preenchimento de links | Administrador da plataforma pede, na área de administração, o preenchimento dos links do YouTube e do Spotify das músicas sem link e acompanha o andamento; o servidor grava só em campo vazio, com auditoria; os demais recebem 403 (BR25) |
| RF29 | Reaproveitar repertório | No repertório vazio de um evento editável, a coordenação pode copiar a revisão publicada ou, na ausência dela, o rascunho salvo de outro evento do mesmo tipo e espaço. A cópia preserva ordem, repetições, momentos, tons e versões das cifras, e começa como uma edição local do rascunho. |
| RF31 | Afinador de instrumentos na web e no app. Aprovado em 11/12/2026, com prioridade P3 provisória | A pessoa abre o afinador e, com o microfone permitido, toca uma nota. A tela mostra a nota, o desvio em cents e se a afinação deve subir ou descer, no modo cromático e nas afinações do violão (Mi Lá Ré Sol Si Mi), do baixo de quatro e de cinco cordas, do cavaquinho, do ukulele e do violino. A permissão só é pedida ao abrir o afinador, nada é gravado nem enviado, e o afinador funciona sem rede (BR26, BR27, [ADR-033](../architecture/ARCHITECTURE.md)) |
| RF32 | Modo músico da Biblioteca | Abrir uma música publicada da Biblioteca direto no modo músico, sem repertório (BR28). Requer conexão |
| RF33 | Desenhos dos acordes | Na música da Biblioteca e no modo músico, web e app mostram acima da cifra o desenho no violão de cada acorde da música, uma vez cada, no tom de leitura, com casas, dedos, pestana, casa inicial e cordas abafadas, soltas e do baixo; o leitor de tela lê cada desenho por extenso. No modo músico, "Mostrar desenhos dos acordes" esconde e mostra os desenhos sem mexer nos acordes da cifra (BR31) |
| RF34 | Playlists | Em uma aba própria, a pessoa cria, renomeia e exclui playlists, adiciona músicas pela Biblioteca ou pela busca da própria playlist, remove, reordena e salva tom e capotraste por música. Só a dona vê suas playlists (BR33) |
| RF35 | Playlist no modo músico | Abrir a playlist no modo músico e passar de música em música, com tom, capotraste salvo, fonte, tema, acordes, Modo ensaio e afinador (BR35) |
| RF36 | Playlist sem rede | Baixar a playlist, abri-la sem rede depois de reiniciar o app, e vê-la atualizada, ou apagada se foi excluída, ao reconectar (BR36) |
| RF37 | Evento a partir da playlist | Usar uma playlist no repertório vazio de um evento de lista livre, ou criar o evento já com ela, copiando as músicas na ordem e no tom original (BR34) |
| RF38 | Riffs e dedilhados no modo músico | No modo músico, web e app têm o interruptor "Mostrar riffs e dedilhados", ligado por padrão, que esconde e mostra riffs, dedilhados, arpejos e tablaturas sem esconder a letra nem os rótulos comuns; a escolha segue de música em música (BR37) |
| RF39 | Rolagem automática no modo músico | No modo músico, web e app oferecem a rolagem automática, desligada ao abrir e ligada só pela pessoa, com cinco velocidades; ela para no fim da música, ao trocar de música e quando a pessoa rola por conta própria (BR38) |
| RF40 | Evento em várias datas | Ao criar o evento, ou depois, quem gerencia eventos acrescenta outras datas com o mesmo repertório. O que se publica numa data aparece em todas, e a cópia baixada numa abre sem rede nas outras. Cada data entra na agenda e no calendário com a própria tela, e é editada, finalizada e cancelada sem mexer nas outras, menos no título, que é de todas (BR39) |
| RF41 | Compartilhar o repertório de um evento por link | Quem publica o repertório gera links da última publicação de um evento, passado, em andamento ou futuro, e pode parar de compartilhar; quem abre o link, com qualquer conta, vê as músicas, toca no modo músico, copia para um evento do mesmo tipo ou guarda numa playlist (BR40) |
| RF42 | Evento recorrente | Quem gerencia eventos cria, por exemplo, "toda sexta às 17h" ou "todo primeiro domingo às 9h", com as opções do Google Agenda (frequência, intervalo, dias, posição no mês e fim). As ocorrências dos próximos 90 dias aparecem na agenda e no calendário, cada uma com repertório vazio e próprio; publicar numa não muda as outras; as seguintes aparecem no calendário como previstas. "Só esta data", "Esta e as seguintes" e "Encerrar a repetição" seguem o BR43; sem a capacidade de gerenciar eventos, o servidor responde 403 (BR42, BR43) |
| RF43 | Lembrete de publicar o repertório | Com a antecedência e a frequência escolhidas no Perfil, cada membro ativo recebe uma notificação push enquanto o evento não tem repertório publicado. Os avisos param ao publicar, cancelar ou finalizar o evento e no início dele; um atraso do servidor gera um aviso só (BR44, BR45) |
| RF44 | Aviso de início do evento | Cada membro ativo recebe uma notificação push na antecedência escolhida no Perfil, por exemplo às 16h para a missa das 17h. No Perfil, a pessoa liga e desliga cada aviso e ativa ou desativa o aparelho; a permissão só é pedida por esse gesto, e sair da conta para os avisos naquele aparelho (BR44, BR45) |
| RF45 | Repertório em PowerPoint | No repertório do evento, o botão "Exportar" oferece o rascunho salvo a quem pode editá-lo e a revisão publicada aos membros; depois, PDF para imprimir ou PowerPoint para projetar, com cifra ou somente letra. O PowerPoint abre no PowerPoint, no Keynote, no LibreOffice e no Google Apresentações, com fundo preto e texto branco; o servidor recusa com 403 quem não tem acesso, e sem rede o botão explica que precisa de internet (BR05, BR46) |
| RF46 | Da música do evento ao modo músico | No repertório do evento, o título da música abre o modo músico daquele evento, já naquela música, com o tom e o capotraste publicados. A mesma música repetida abre na posição tocada. Se a cópia do aparelho é de uma revisão sem essa música, o modo músico lê do servidor; sem rede, abre na primeira e avisa, sem tocar outra no lugar. A música que só está no rascunho abre na Biblioteca, porque os músicos ainda não a veem. Na web, com o repertório editado e não salvo, a tela pergunta antes de sair. "Ver na Biblioteca", nas reticências de cada música do rascunho, continua levando à página dela (RF16, RF17) |
| RF47 | Uso do app | Quem administra a plataforma vê os totais das últimas 12 semanas e quantos ministérios publicam com regularidade, sem nomes nem conteúdo (BR57) |
| RF48 | Versões da cifra | A página da música oferece "Completa", "Simplificada", "Riff" e "Letra", só as que existem. A escolha segue para o modo músico e, na web, fica no endereço. Quem propõe uma nova versão diz qual delas envia; no repertório, "Trocar a versão da cifra" escolhe a de cada item (BR58) |

## Requisitos não funcionais
| ID | Requisito | Verificação proposta |
|---|---|---|
| RNF01 | Segurança | TLS, tokens validados por emissor/audiência/expiração, autorização por recurso, testes negativos de acesso cruzado |
| RNF02 | Privacidade | Minimização, política LGPD, exportação/exclusão conforme aplicável, sem segredos em logs |
| RNF03 | Desempenho | API p95 até 500 ms para leituras comuns em teste de 100 usuários concorrentes; abertura local até 2 s em dispositivo de referência |
| RNF04 | Disponibilidade | Meta mensal 99,5% para API, com monitoramento; modo offline independe da API |
| RNF05 | Acessibilidade | WCAG 2.2 AA na web; leitores de tela, contraste e alvos de toque adequados no mobile |
| RNF06 | Compatibilidade | Testar Chrome, Safari, Firefox e Edge atuais; Android/iOS conforme versões suportadas pelo Expo escolhido |
| RNF07 | Integridade | Transações, chaves estrangeiras, revisão otimista e downloads atômicos |
| RNF08 | Observabilidade | Logs estruturados sem letras/tokens, métricas, alertas e rastreamento por request ID |
| RNF09 | Recuperação | Backups diários; metas RPO 24h/RTO 8h; testar restauração antes do lançamento |
| RNF10 | Manutenibilidade | Módulos independentes, contratos OpenAPI, CI com lint, tipos e testes |
| RNF11 | Offline | Persistência após reinício; aviso de cache antigo; sem promessa de armazenamento permanente no navegador |
| RNF12 | Usabilidade musical | Sem rolagem horizontal obrigatória para leitura normal; acordes associados à letra; controles acessíveis durante execução |
