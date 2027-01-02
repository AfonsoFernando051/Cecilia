# Decisões de produto

Registro das definições dadas pelo usuário em 05/12/2026. Os textos citam a lei como referência; a leitura jurídica não foi validada aqui. O estado de cada demanda está no [backlog](../BACKLOG.md).

## Posicionamento — produto, não MVP
Decidido em 09/12/2026, a pedido do usuário: o app é tratado como produto. O que antes era justificado como "MVP" ou "protótipo" deixa de ser desculpa para atalho, lacuna ou dado fictício; o escopo de lançamento continua o do [PRD](PRD.md). O modo `demo` segue como ferramenta de desenvolvimento e teste, apresentado ao usuário como "demonstração". O histórico das etapas já concluídas (E1, DEM-008) mantém a linguagem da época.

## DEM-011 — Identidade
Autenticação própria no backend NestJS, com sessões no PostgreSQL. Ver [ADR-009](../architecture/ARCHITECTURE.md).

## DEM-031 — Unidade de organização
O ministério é a única unidade de organização do produto. O campo "Comunidade" foi retirado; o "Local" continua sendo uma informação do evento. Ver [ADR-010](../architecture/ARCHITECTURE.md).

## DEM-006 — Offline, revogação e exclusão de conta
Decidido:
- A cópia offline vale por até 7 dias desde a última autorização online. O app mostra o vencimento e permite renovar antes da missa.
- A revogação é imediata na API: remover um membro ou retirar uma música bloqueia novos acessos e downloads. Cada aparelho invalida a cópia afetada na próxima conexão. Sem rede, vale o prazo já concedido. Vencido o prazo, o app bloqueia a abertura até revalidar (BR12).
- O logout limpa os dados privados locais da conta.
- A exclusão confirmada revoga todas as sessões e dispara a limpeza nos aparelhos quando voltarem a se conectar. O servidor elimina os dados pessoais sem motivo válido para retenção. Repertórios e eventos do ministério podem ser preservados com a autoria desvinculada, quando couber.

A definir:
- Finalidade e prazo de cada dado retido, incluindo auditoria e backups (LGPD, arts. 15, 16 e 18).

Esclarecido em 06/12/2026, ao implementar a conferência da DEM-021 ([ADR-019](../architecture/ARCHITECTURE.md)):
- Ao abrir o app e ao reconectar, o app confere as cópias com o servidor. Uma revisão nova é baixada sozinha, e a conferência bem-sucedida renova a validade de 7 dias.
- Se o servidor deixar de entregar uma música da cópia (retirada ou sem autorização offline), a cópia inteira é apagada do aparelho, a pessoa é avisada e pode baixar de novo.

Teste de aceite (DEM-021): fechar e reabrir o app em modo avião, abrir um repertório válido, bloquear um vencido e confirmar que a reconexão remove o acesso revogado.

## DEM-005 — Fonte litúrgica
Decidido: o Diretório da Liturgia da Igreja no Brasil, da CNBB, é a referência editorial. Começa pelo rito romano no Brasil e por uma diocese piloto, de preferência a do primeiro ministério que testar o app.

Proposta para o piloto: importar data, celebração, tempo e cor litúrgica, registrando edição da fonte, região e revisão editorial. Leituras integrais e textos litúrgicos ficam fora do escopo inicial.

Pendente de terceiros: confirmar com a CNBB ou a Edições CNBB quais dados podem ser reutilizados no app; confirmar com a diocese a fonte das festas, solenidades e transferências locais; escolher a diocese.

Enquanto a reutilização estiver pendente, o calendário fictício continua identificado como tal e as sugestões reais são só por momento litúrgico.

## DEM-004 — Licenças do catálogo
**Retirada do projeto em 23/12/2026**, a pedido do usuário: os direitos autorais serão tratados de outra maneira, fora da documentação e do sistema. Saíram o requisito RNF13, a página "Direitos autorais" da web e do app, a minuta da política e as pendências de licenciamento. A moderação e a denúncia de músicas continuam. O registro de autorização por música já tinha saído em 13/12/2026 ([ADR-036](../architecture/ARCHITECTURE.md)).

## Aprovações de 07/12/2026
O usuário aprovou as recomendações da [pesquisa](PESQUISA_DECISOES_2026-12.md). A leitura jurídica segue sem validação por advogado.

- **DEM-005 — calendário.** Calcular o calendário no próprio sistema antes da resposta da CNBB, sem textos litúrgicos. Dados próprios do Brasil só entram conferidos contra o Diretório impresso; até a revisão, o calendário se identifica como calculado e não revisado. Substitui a regra de manter só o calendário fictício.
- **DEM-006 — retenção.** Sessões revogadas na hora do pedido confirmado; nome, e-mail, senha e vínculo Google eliminados em até 15 dias, período em que o pedido pode ser desfeito; registros de acesso (data, hora, IP) por 6 meses; backups expiram em até 30 dias; repertórios e eventos preservados com a autoria desvinculada.
- **DEM-012 — hospedagem.** Fly.io em São Paulo (`gru`), API e Postgres 18. A conta e o pagamento são do usuário.
- **DEM-007** um ministério piloto, o mesmo que define a diocese e o repertório. **DEM-022** lançar sem cobrança. **DEM-032** exportar os valores antigos e remover a coluna. **ADR-008** opção (a) no mobile.

## Cores e modo claro/escuro (07/12/2026)
O usuário aprovou o canvas "Paletas Missa Música" e pediu que cada pessoa possa trocar as cores e o modo claro ou escuro. Implementado: as três paletas do canvas mais a anterior ("Clássico"), com a recomendada no canvas (Laranja quente) como padrão. O modo continua seguindo o sistema até a pessoa escolher. Ver [design system](../design/DESIGN_SYSTEM.md).

## Retiro (07/12/2026)
O usuário pediu o tipo de evento "Retiro", com vários momentos como a missa, mas com várias músicas em cada um. Decidiu que os nomes dos momentos são livres, sem lista pronta, e que o retiro tem data de término. Ver [ADR-025](../architecture/ARCHITECTURE.md).

## Eventos em andamento (07/12/2026)
O usuário pediu que o evento do momento não vá para os anteriores: durante duas horas a partir do início ele fica numa categoria "Em andamento", destacado com a cor escolhida nas preferências. Ver BR18 em [BUSINESS_RULES.md](BUSINESS_RULES.md). A extensão ao retiro (todo o período) e a exclusão dos cancelados são leituras da implementação.

## Finalizar o evento em vez de duração fixa (12/12/2026)
O usuário pediu que a missa dure 3 horas e, antes de isso ser feito, trocou o pedido: nada de período fixo de finalização, porque as missas acabam em momentos distintos; quem quiser finaliza. Escolhas dele: o evento sem ninguém finalizar fica em andamento até alguém finalizar, e quem pode editar o evento pode finalizá-lo. Substitui as duas horas de 07/12/2026. Ver BR18 em [BUSINESS_RULES.md](BUSINESS_RULES.md) e o [ADR-035](../architecture/ARCHITECTURE.md). Leituras da implementação: o retiro não se finaliza, porque tem término próprio; os eventos que já passariam pela regra antiga entraram como finalizados na migração.

## Sem permissões por música (13/12/2026)
O usuário notou as permissões por música (exportar PDF e outras) e pediu: se a música está na biblioteca, já tem tudo isso. Escolheu remover o registro de autorização inteiro e valer para todas as músicas, as já publicadas também. Ver BR05 em [BUSINESS_RULES.md](BUSINESS_RULES.md) e o [ADR-036](../architecture/ARCHITECTURE.md).

## Horário de término do retiro (07/12/2026)
O usuário pediu que o retiro tenha também horário de término e fique em andamento nesse período. Os formulários exigem o horário; a API o aceita ausente, para os retiros já gravados, que seguem valendo até o fim do último dia. Essa tolerância é leitura da implementação.

## Modo ensaio e referências de mídia (07/12/2026)
O usuário pediu um Modo ensaio pessoal no modo músico, que começa desligado, e a abertura de gravações no YouTube ou no Spotify pelo link oficial, sem reprodução dentro do app. A primeira forma ligava o link ao item do repertório. No mesmo dia o usuário mudou: o link é da música, não do evento, como no Cifra Club, e dá para ouvir sempre que a música é aberta ou posta num repertório. Escolhas dele:

- Quem envia a cifra informa o link, conferido na aprovação; numa música já publicada, só a moderação altera.
- A gravação abre fora do app.
- Um vídeo do YouTube e uma faixa do Spotify por música.
- No modo músico, a ação aparece só com o Modo ensaio ligado.

Ver BR19 e [ADR-026](../architecture/ARCHITECTURE.md).

## Textos traduzíveis (08/12/2026)
O usuário pediu que os textos deixem de ficar escritos no código, para o idioma poder ser trocado, e aprovou um pacote próprio, sem biblioteca. Nenhum idioma além do português foi pedido. Ver [ADR-027](../architecture/ARCHITECTURE.md).

A definir:
- Os nomes das celebrações e os avisos do calendário litúrgico. São dados litúrgicos: traduzi-los pede uma fonte aprovada para o outro idioma.
- Se um dia houver mais de um idioma ao mesmo tempo, como cada pessoa escolhe o seu. Hoje o idioma é um só para os apps, o e-mail e os nomes gravados.

## Espaço pessoal (08/12/2026)
O usuário observou que muita gente se cadastra sem ter ou querer um ministério, e que há músicos que tocam sozinhos. Aprovou o formato de espaço pessoal, um ministério de uma só pessoa, e pediu o registro da arquitetura. Os detalhes estão na [ADR-028](../architecture/ARCHITECTURE.md), e foi implementado no mesmo dia. Confirmado: o nome é “Meu espaço”; quem já participa de um ministério também pode criá-lo; a exclusão da conta apaga o conteúdo dele.

## Nome do produto (08/12/2026)
O usuário decidiu que o aplicativo e a web se chamam **Cecília**, no lugar de “Missa Música”. Mudou o que a pessoa vê: telas, e-mail de redefinição de senha, nome do app no aparelho e remetente de exemplo. Os identificadores técnicos continuam os antigos (pacotes `@missa/*`, `br.com.missamusica`, esquema e slug `missa-musica`, nomes no Fly.io, bancos locais). Trocá-los é uma decisão separada, que fica mais cara depois da primeira publicação nas lojas ou do primeiro deploy. A disponibilidade do nome (marca, lojas, domínio) não foi verificada. O nome interno dos documentos de design (“canvas Missa Música”) é histórico.

## Correção de momentos e tempos (08/12/2026)
O usuário decidiu que a moderação corrige os momentos e os tempos litúrgicos de uma música, na análise e depois de publicada, com registro em auditoria, como já acontece com os links. Ver BR21.

## Espaço pessoal por padrão (08/12/2026)
Testando o app no aparelho, o usuário pediu que o cadastro não pergunte entre criar ministério e usar sozinho: toda conta já tem o espaço individual, e criar um ministério ou entrar em um fica para quando a pessoa quiser. Ver BR20 e ADR-028.

## Aprovação por outra pessoa (08/12/2026), substituída em 09/12/2026
O usuário decidiu que quem envia uma cifra não a aprova, ainda que seja da moderação. Em 09/12/2026 ele pediu o contrário: a moderação pode aprovar as próprias cifras. A aprovação continua exigindo o registro de autorização (BR05), e a tela avisa que a cifra é de quem a consulta. Ver BR22. Consequência: a revisão por uma segunda pessoa deixa de ser garantida pelo sistema; conferir os direitos de cada obra passa a depender de quem modera.

## Momento e tempo litúrgico só na música da missa (09/12/2026)
O usuário decidiu que esses campos só existem na música marcada com a categoria Missa, e que a moderação pode alterar categorias, momentos e tempos de uma música já inserida. Ver BR21 e BR23.

## Administrador da plataforma (10/12/2026)
O usuário pediu um perfil de administrador, com uma aba própria para pesquisar usuários e atribuir ou retirar os papéis de moderador e de administrador. Ver BR24 e ADR-031.

## Momento do Amém na missa (12/12/2026)
O usuário pediu o momento do Amém nos eventos de missa. Ele entra no modelo da missa e nas categorias de momento das músicas, entre o Santo e o Cordeiro de Deus, a posição da oração eucarística. Eventos e músicas existentes não mudam. Ver BR08.

## Marcações e links só pela nova versão (14/12/2026)
O usuário pediu que a página da música na Biblioteca deixe de editar os links do YouTube e do Spotify e as marcações, porque qualquer mudança nos dados da música deve passar por "Propor nova versão". Escolhas dele: as marcações (momentos, tempos litúrgicos e categorias) passam a ir na proposta de nova versão e só valem quando a moderação aprova, como os links; a correção direta da moderação continua, mas só na tela de análise. Substitui a parte "também na página da música" de 08/12/2026. Ver BR19 e BR21 em [BUSINESS_RULES.md](BUSINESS_RULES.md) e o [ADR-039](../architecture/ARCHITECTURE.md).

## Moderação propõe versão de qualquer música (15/12/2026)
O usuário notou que "Propor nova versão" não aparecia: só quem enviou a música propunha, e as cifras importadas em lote não têm autor registrado. Ele decidiu que a moderação também propõe nova versão de qualquer música publicada, uma por vez, como quem a enviou. A proposta passa pela análise como as outras, e quem modera pode aprovar a própria versão (BR22). Consequência: uma pessoa da moderação muda sozinha a cifra, os links e as marcações de qualquer música, com registro em auditoria. A fila e a análise passam a dizer quem criou a versão, e não quem enviou a música. Ver BR06.

## Rolagem automática para todos enquanto não há planos (15/12/2026)
O usuário pediu a rolagem automática no modo músico, ligada pela pessoa (BR38). O PRD a lista entre os recursos Premium, mas o lançamento vai sem cobrança (DEM-022) e nenhum recurso Premium tem bloqueio hoje: a exportação em PDF também vale para todos. A rolagem segue o mesmo caminho e fica liberada; quando a DEM-022 modelar os direitos na API, ela é o direito `auto_scroll` que o domínio já tem, com a validação no servidor.

## Evento em várias datas (15/12/2026)
O usuário pediu para criar o mesmo evento em várias datas com o mesmo repertório. Os exemplos dele: um retiro que acontece várias vezes no ano e a missa de sábado à noite, que é a mesma de domingo de manhã. Ver BR39 em [BUSINESS_RULES.md](BUSINESS_RULES.md) e o [ADR-040](../architecture/ARCHITECTURE.md). Leituras da implementação, a confirmar com ele:

- O repertório é um só, e não uma cópia por data: mudar numa data muda em todas, também nas que já passaram.
- O título vale para todas as datas; dia, horário, fuso e local são de cada uma.
- Cancelar e finalizar valem só para a data aberta. Transferir leva todas.
- As datas são escolhidas uma a uma, até 50, sem regra de repetição ("todo sábado").

## Eventos recorrentes e lembretes (15/12/2026)
O usuário pediu eventos que se repetem, salvos na agenda e no calendário mesmo sem repertório, um lembrete para terminar e publicar o repertório do próximo evento e um aviso de que o evento vai começar. Ver BR42 a BR45 em [BUSINESS_RULES.md](BUSINESS_RULES.md), o [ADR-043](../architecture/ARCHITECTURE.md) e o [ADR-044](../architecture/ARCHITECTURE.md). Escolhas dele:

- Os avisos chegam por push enviado pelo servidor, no celular e no navegador.
- A repetição é flexível como a do Google Agenda: a mesma pessoa toca todo primeiro domingo num lugar, toda sexta noutro e uma quarta por mês num terceiro.
- Os dois avisos vão a todos os membros ativos do ministério.
- No lembrete do repertório, a antecedência diz quando ele começa, e a frequência, de quanto em quanto tempo ele se repete até a publicação ou o início do evento.

Leituras da proposta, que ele aprovou em 15/12/2026 junto com as ADR-043 e ADR-044:
- Cada ocorrência tem o próprio repertório, ao contrário das várias datas (BR39).
- As ocorrências existem como eventos até 90 dias à frente; além disso, aparecem só como previstas no calendário.
- Mudar a repetição vale só para a frente, e as ocorrências com repertório nunca são apagadas.
- O retiro e a novena não se repetem.
- Os avisos valem para todos os eventos, não só para os recorrentes.
- As opções e os padrões de antecedência e frequência do BR44.
- O aviso não leva o local.

## Identificador do app (16/12/2026)
O usuário decidiu que o pacote do app passa a ser `br.com.cecilia`, no lugar de `br.com.missamusica`, antes da primeira publicação nas lojas. O identificador do iOS (`bundleIdentifier`) acompanha o do Android, porque os dois eram iguais e o aviso por push do iOS usa esse identificador (ADR-044). Os demais identificadores técnicos da decisão do nome do produto continuam: esquema e slug `missa-musica`, pacotes `@missa/*`, nomes no Fly.io e bancos locais. Impacto no [ADR-029](../architecture/ARCHITECTURE.md) e na DEM-080.

## Repertório em PowerPoint (16/12/2026)
O usuário perguntou se dava para exportar o repertório em PowerPoint, além do PDF, e pediu a implementação. Escolhas dele: vale para toda música da biblioteca, como o PDF (BR05); a pessoa escolhe com cifra ou somente letra; fundo preto com texto branco, sem as cores da marca; e a forma de gerar o arquivo ficou a critério da implementação. Ver BR46 em [BUSINESS_RULES.md](BUSINESS_RULES.md) e o [ADR-045](../architecture/ARCHITECTURE.md). Como a rolagem automática e o PDF, o PowerPoint fica liberado para todos enquanto não há planos (DEM-022). Leituras da implementação, a confirmar com ele: a capa e o slide de abertura de cada música, os limites de 6 linhas de letra e 12 de cifra por slide e o botão único "Exportar", que pergunta o arquivo depois da fonte.

## Convite como link de grupo (20/12/2026)
O usuário pediu que o convite enviado não expire por pessoa, "da mesma maneira que funciona link para entrar em grupo de whatsapp", e que quem o recebe confirme se quer entrar no ministério. O link passa a servir para várias pessoas, sem prazo, até ser revogado. Ver BR13 e BR49 em [BUSINESS_RULES.md](BUSINESS_RULES.md) e o ADR-047.

## Evolução do Treino vocal (21/12/2026)
O usuário pediu que o Treino vocal cresça para cantores de vários níveis e aprovou usar o microfone também nele, não só no afinador. As garantias da BR26 continuam: o som é analisado em memória, no aparelho, e nada é gravado nem enviado. A BR26 e o texto da permissão mudam junto com o primeiro recurso que usar o microfone (DEM-108), para a promessa publicada nunca ficar atrás do que o app faz.

Pediu também a pesquisa de mercado, a documentação e o início da implementação, e delegou a Claude as escolhas do caminho. Escolhas feitas por delegação, que ele pode rever: o teto provisório de cada voz, o formato "ouça, depois cante", a pausa quando o app sai da vista e o nome "Treino vocal" mantido na interface. No mesmo dia, pediu exercícios para evoluir a voz, não só para aquecer, com vibrato, afinação e aumento da extensão (DEM-110). Os padrões, os níveis e a regra de avanço foram propostos por Claude e valem até a revisão de um profissional da voz.

Ainda em 21/12/2026, depois de testar com a própria voz, pediu para seguir com as próximas funções. Claude propôs e implementou "Dar o tom" (BR53), "Minha extensão" (BR50) e "Tom para a minha voz" (BR54), com as notas da melodia informadas por quem contribui, sem ser obrigatório, e conferidas pela moderação. Depois, no mesmo dia, o Treino vocal sem rede na web (DEM-107) e o metrônomo (BR55).

Em 29/12/2026, disse que não conhece um professor de canto ou fonoaudiólogo para revisar os exercícios e decidiu avançar na medida do possível. Isso substitui o aceite da DEM-110 que pedia a revisão antes de publicar. Os tetos de cada voz continuam provisórios até essa revisão.

A pesquisa e o que ainda depende dele estão em [Estúdio Vocal](../vocal-studio/README.md).

## Recuperação de senha explícita (22/12/2026)
O usuário pediu que a recuperação de senha diga quando o e-mail não tem conta e, quando tem, só mande conferir a caixa de entrada. A resposta deixa de ser a mesma nos dois casos. Quem testa endereços passa a saber quais têm conta, o que o cadastro já permitia; o limite de tentativas continua (3 por e-mail e 20 por endereço de rede, por hora).

## Lançamento em produção (23/12/2026)
O usuário decidiu:
- Domínio `appcecilia.com.br`, com o plano de banco mais barato da Fly.
- Os dados da homologação vão para a produção.
- Aberto a quem tem 13 anos ou mais. No mesmo dia, ao declarar o público-alvo no Google Play, trocou a decisão anterior, que incluía crianças.
- Fernando Afonso de Souza Dias responde pelo serviço e pelos dados, com contato em appcecilia2027@gmail.com (o e-mail do app, no lugar do pessoal, desde 28/12/2026). Os dois dados são públicos.

Proposto por Claude nos textos e ainda sem revisão jurídica: quem tem de 13 a 17 anos usa com autorização do responsável legal. O cadastro não pergunta a idade nem registra essa autorização.

## Uso do app (25/12/2026)
O usuário não sabia se as pessoas usam o Cecília e pensou num histórico de ações para os administradores. Aprovou a alternativa proposta por Claude: totais por semana, sem nomes nem conteúdo, na área “Uso” (BR57, ADR-050). Pediu também gráficos para analisar: entraram na mesma área, com os mesmos totais. O registro da abertura de cifras fica para depois, se fizer falta.

## Marketing (23/12/2026)
O usuário pediu o estudo de marketing da web e do app e, depois, que ele fosse levado ao app num pull request. O estudo está em [MARKETING.md](MARKETING.md), como proposta. Claude implementou só o que não muda uma regra aprovada: a apresentação pública, a prévia dos links e a orientação aos buscadores (BR56). Ficam para decisão do usuário: abrir parte da Biblioteca a quem não tem conta (muda o RF05, DEM-119), abrir o repertório por link sem conta (muda o BR40, DEM-120) e o nome na Google Play.

## Versão 1.2.0 (27/12/2026)
Com a v1.1.0 em produção, o usuário pediu para iniciar as funcionalidades sugeridas para a v1.2.0:
- Abrir sem conta o repertório recebido por link (DEM-120, muda o BR40, ADR-052).
- Páginas públicas por momento da missa e tempo litúrgico (DEM-119, muda o RF05).
- Escala de músicos, com confirmação de presença.
- Importar arquivos ChordPro.

## Listas públicas de músicas (27/12/2026)
O usuário pediu, entre as funcionalidades da v1.2.0, páginas públicas por momento da missa e tempo litúrgico (DEM-119). Isso muda o RF05: sem conta, a pessoa vê título, artista e tom original; a cifra continua pedindo conta. Proposto por Claude e ainda sem revisão do usuário: os endereços em português (`/musicas/entrada`), mostrar uma vez o mesmo título do mesmo artista e o aviso de que não é uma lista litúrgica oficial.

## Escala de músicos (28/12/2026)
O usuário aprovou as cinco regras sugeridas por Claude: monta a escala quem já gerencia eventos; uma ou mais funções por pessoa, da lista ou criadas; “Vou” ou “Não posso”, com motivo opcional, até o evento começar; todos veem quem vai, e só quem monta vê o motivo; avisos ao ser escalado, para quem não respondeu e para quem montou, quando alguém não pode (BR59, BR60, ADR-054).

Escolhas de Claude ao implementar, ainda sem revisão do usuário: a lista de funções; lembrar 3 dias e 1 dia antes; quem escala a si mesmo já entra como “Vai”; a própria pessoa também vê o seu motivo; o aviso de falta não diz o nome; e quem monta pode trocar alguém até o fim do evento.

## Casamento (28/12/2026)
O usuário pediu o tipo de evento Casamento (BR63). Escolhas de Claude ao implementar, ainda sem revisão do usuário: momentos com nome dado pela equipe, como no retiro, no lugar da lista livre; sem repetição, sem dia litúrgico e sem começar por uma playlist.

## Redes sociais e APK no site (29/12/2026)
O usuário pediu os links do Instagram e do Facebook e, enquanto o app está em teste fechado na Google Play, avisar que ele virá e oferecer o APK no site (DEM-156). Escolhas de Claude ao implementar, ainda sem revisão do usuário: os links também no Perfil da web e do app; o APK hospedado nas releases do GitHub, e não no servidor da web; e o APK sair da página quando a ficha pública for configurada.

## Calendário do Brasil (29/12/2026)
O usuário decidiu ligar o calendário do Brasil sem esperar a conferência no Diretório impresso de 2027, que não está aberto na internet. Substitui, para estas regras, a exigência da DEM-005 aprovada em 07/12/2026: Epifania, Ascensão, São Pedro e São Paulo, Assunção e Todos os Santos no domingo, e Nossa Senhora Aparecida em 12 de outubro. As nove datas de 2027 que mudam foram comparadas com fontes secundárias. O calendário continua identificado como calculado e não revisado. Datas de diocese e padroeiros seguem fora. Ver [ADR-057](../architecture/ARCHITECTURE.md).

## Anotações por música (29/12/2026)
O usuário pediu anotações como “entra só no refrão” e “nota longa no ofertório”, ligadas à escala. Escolheu ter as da equipe, dirigidas a uma função, e um lembrete particular (BR71, BR72, ADR-058). Escolhas de Claude ao implementar, ainda sem revisão do usuário: 200 e 500 letras; uma anotação por função; o lembrete ser da música, e não do evento; e as da equipe ficarem fora do link, do PDF e do PowerPoint.

## Templates de momentos (29/12/2026)
O usuário pediu templates de momentos para eventos como retiro e casamento, criados por qualquer pessoa e disponíveis a todos com aprovação de um moderador; templates também nos ensaios, inclusive de missa; e que o ensaio com template possa virar um evento do tipo usado. Substitui, em parte, a decisão de 07/12/2026 de que o retiro não tem lista pronta: os nomes continuam livres. Ele confirmou as cinco propostas da [especificação](TEMPLATES_DE_MOMENTOS.md): transformar o ensaio e criar um evento a partir dele; só criar quando o ensaio se repete, tem várias datas, já começou ou passou; autor visível só para a moderação; e o autor pode tirar do ar o próprio template. Escolha de Claude ao implementar a primeira etapa, ainda sem revisão do usuário: remover um momento leva junto as músicas dele, depois de perguntar.

Em 01/01/2027, o usuário pediu a etapa do ensaio que vira evento (DEM-165). Escolhas de Claude ao implementar, ainda sem revisão do usuário: ao virar retiro, a escala sempre responde de novo, porque o evento passa a ter término (BR59); uma data cancelada conta como outra data; e as ações somem enquanto o repertório tem edição por salvar.

## Apoio voluntário e app na web (30/12/2026)
O usuário não quer cobrar nada por enquanto. Pediu para tirar a tela de Planos e, no lugar, pedir ajuda voluntária para os custos, com o Pix do app em QR Code, no valor e na hora que a pessoa quiser (BR79). Pediu também que a web ofereça o app a quem já entrou, avisando que ele virá à Google Play (BR80). O servidor continua respondendo `GET /me/entitlements`, porque os apps já instalados o consultam. Escolhas de Claude ao implementar, ainda sem revisão do usuário: os textos; mostrar o nome de quem recebe; e o pedido ficar só na tela própria, sem avisos no resto do app. No mesmo dia, pediu para incluir o Pix de um parceiro, de chave `belohorizonte@misericordia.com.br` (BR81). Ele informou só a chave: o nome Aliança de Misericórdia veio do domínio do e-mail. Ainda em 30/12/2026, o usuário informou que quem recebe nesse Pix é a Fraternidade de Belo Horizonte; a tela segue apresentando a Aliança como parceira.

A [política de pagamentos da Google Play](https://support.google.com/googleplay/android-developer/answer/10281818) dispensa o sistema de cobrança dela quando a contribuição vai inteira a quem criou e não dá conteúdo nem serviço digital em troca. Por isso a tela não pode passar a oferecer selo, recurso ou agradecimento dentro do app. A App Store tem regras próprias, a conferir antes de publicar no iPhone.

## Gêneros em Resenha/Fraternidade (30/12/2026)
O usuário pediu gêneros como rock, sertanejo e reggae na categoria Resenha/Fraternidade, mostrados como os momentos na Missa e com o nome "Gênero" (BR83). Escolhas de Claude ao implementar, ainda sem revisão do usuário: completar a lista com MPB, pop, samba/pagode, forró, axé e rap; permitir mais de um gênero por música; e deixar o gênero opcional.

## Avisos de contas novas (30/12/2026)
O usuário pediu que os administradores saibam, por e-mail e por notificação, quando alguém cria conta. Aprovou a proposta de Claude: notificação na hora, resumo diário por e-mail, só para administradores e com cada aviso podendo ser desligado (BR85, ADR-060). Escolhas de Claude ao implementar, ainda sem revisão do usuário: o resumo às 8h; o primeiro nome com a inicial do último; os dois avisos ligados desde o início; e o texto incluído no aviso de privacidade.

## Encerrar na virada do dia o evento que ninguém finalizou (01/01/2027)
Um ensaio de 28/12 ainda ocupava o destaque do Início em 01/01. O usuário aprovou a proposta de Claude: o evento de um dia que ninguém finalizou passa sozinho para os anteriores na virada do dia, e "Finalizar evento" continua para encerrar antes. Substitui, só nisso, a decisão de 12/12/2026 de deixá-lo em andamento até alguém finalizar. Escolha de Claude ao implementar, ainda sem revisão do usuário: ao menos quatro horas em andamento, para o evento que começa tarde, como a missa da noite de Natal, não sair do destaque no meio. Ver BR18 em [BUSINESS_RULES.md](BUSINESS_RULES.md) e o [ADR-035](../architecture/ARCHITECTURE.md).

## Ordem combinada
Login próprio primeiro. Depois, aprovar a política offline e validar a mecânica com conteúdo fictício. Em paralelo, escolher a diocese piloto e obter a autorização da fonte litúrgica, antes de publicar conteúdo real.
