/** Uma tarefa ou explicação do manual: texto corrido, passo a passo ou os dois. */
export interface ManualTopic {
  readonly title: string;
  readonly text?: string;
  readonly steps?: readonly string[];
  readonly tip?: string;
  /** Trata do apoio por Pix, que o app da loja não tem (BR84). */
  readonly aboutSupport?: true;
}

export interface ManualChapter {
  /** Endereço do capítulo na página da web (`/manual#repertorio`). */
  readonly id: string;
  readonly title: string;
  readonly intro: string;
  readonly topics: readonly ManualTopic[];
}

/**
 * O manual do usuário (BR70): a mesma fonte para a tela da web, a do app e o PDF. Nome de botão ou
 * de tela vai entre aspas curvas, escrito como no app: um teste confere se ele ainda existe.
 */
export const ptBRManual: {
  readonly title: string;
  readonly intro: string;
  readonly open: string;
  readonly openFull: string;
  readonly seeAll: string;
  readonly contents: string;
  readonly tip: string;
  readonly download: string;
  readonly downloading: string;
  readonly downloadFailed: string;
  readonly downloadOffline: string;
  readonly backToApp: string;
  readonly chapters: readonly ManualChapter[];
} = {
  title: 'Manual do Cecília',
  intro:
    'O que o Cecília faz e como usar cada parte, do primeiro acesso à hora de tocar. Vá direto ao capítulo de que precisa.',
  open: 'Manual',
  openFull: 'Abrir o manual',
  seeAll: 'Ver o manual completo',
  contents: 'Neste manual',
  tip: 'Dica',
  download: 'Baixar em PDF',
  downloading: 'Preparando o PDF…',
  downloadFailed: 'Não foi possível baixar o manual. Tente de novo.',
  downloadOffline: 'Conecte-se à internet para baixar o PDF.',
  backToApp: 'Voltar ao Cecília',
  chapters: [
    {
      id: 'primeiros-passos',
      title: 'Primeiros passos',
      intro:
        'O Cecília reúne cifras, repertórios e a agenda do ministério de música. Você pode usá-lo em equipe ou por conta própria.',
      topics: [
        {
          title: 'Recebi um convite',
          text: 'Abra o link, entre ou crie uma conta e toque em “Entrar no ministério”. Os eventos da equipe aparecem no Início.',
        },
        {
          title: 'Coordeno uma equipe',
          steps: [
            'Em Perfil, toque em “Criar ou entrar em um ministério”, dê um nome e toque em “Criar ministério”. Se você já participa de um, o botão se chama “Criar ou entrar em outro”.',
            'Convide as pessoas em Ministério, na parte “Convites”.',
            'Crie o primeiro evento, monte o repertório e publique.',
          ],
        },
        {
          title: 'Toco ou canto por conta própria',
          text: 'Use “Meu espaço”, que já vem com a conta e só você vê. Nele você cria eventos e repertórios sem convidar ninguém. Dá para participar de ministérios e manter o seu espaço.',
        },
        {
          title: 'Onde fica cada coisa',
          text: 'Início mostra o próximo evento e os atalhos. Eventos guarda a agenda e os repertórios. Biblioteca tem as cifras. Playlists são as suas listas. Ministério mostra a equipe. Perfil tem a conta, os avisos e a aparência. Calendário, Downloads, Afinador, Metrônomo e Treino vocal ficam em “Atalhos”, no Início. No computador, estão também no menu lateral. No celular, o que não está na barra de baixo aparece em Perfil, na parte “Mais seções”.',
        },
        {
          title: 'Trocar de ministério',
          text: 'O seletor com o nome do ministério fica no alto da tela Início e, no computador, no menu lateral. Escolha nele a equipe ou o seu espaço. Os eventos e as permissões mudam junto. Confira essa escolha antes de criar um evento.',
        },
        {
          title: 'Usar no celular e no computador',
          text: 'O Cecília abre no navegador, em appcecilia.com.br, sem instalar nada. No Android há também o aplicativo: no navegador, abra “Baixar o app”, no menu lateral ou em Perfil. No iPhone, no iPad e no computador, continue pelo navegador. A conta é a mesma, e o que você salva em um aparece no outro.',
        },
        {
          title: 'Fazer o passeio guiado',
          text: 'O Início tem um passeio rápido pelas telas. Para repetir, toque em “Rever tour”, abaixo dos atalhos.',
        },
      ],
    },
    {
      id: 'eventos',
      title: 'Eventos',
      intro:
        'Cada missa, ensaio, retiro, louvor, resenha, novena ou casamento é um evento, com data, local e repertório.',
      topics: [
        {
          title: 'Criar um evento',
          steps: [
            'Em Eventos, toque em “Novo evento”.',
            'Escolha o tipo e preencha título, data, horário e local. O tipo não muda depois.',
            'Toque em “Criar evento”. O próximo passo é montar o repertório.',
          ],
          tip: 'Em um ministério, só cria eventos quem tem a permissão “Gerenciar eventos”. No seu espaço, você sempre pode.',
        },
        {
          title: 'Escolher o tipo certo',
          text: 'Na missa, o repertório já vem com os momentos, da entrada ao canto final. No retiro e no casamento, você dá nome aos momentos. O ensaio é uma lista livre, que também pode ser dividida em momentos. Nos outros tipos, a lista é sempre livre.',
        },
        {
          title: 'Mesmo repertório em mais de uma data',
          text: 'Use “Adicionar outra data”. Serve para a missa de sábado à noite e a de domingo de manhã, por exemplo. O que você mudar no repertório vale para todas as datas.',
        },
        {
          title: 'Evento que se repete, com repertório próprio',
          text: 'Ao criar o evento, escolha em “Repetir” a frequência. Cada data vira um evento separado, com o seu repertório. Retiro, novena e casamento não se repetem.',
        },
        {
          title: 'Reaproveitar um evento',
          steps: [
            'Abra o evento e, nas reticências, toque em “Duplicar evento”.',
            'Escolha a nova data e crie. O repertório vem junto; a escala, não.',
            'Revise, salve e publique o repertório da cópia.',
          ],
        },
        {
          title: 'Finalizar ou cancelar',
          text: 'Um evento de um dia fica em andamento até alguém tocar em “Finalizar evento” ou, se ninguém tocar, até a virada do dia. O retiro termina sozinho, no horário informado. “Cancelar evento” não pode ser desfeito.',
        },
      ],
    },
    {
      id: 'repertorio',
      title: 'Repertório',
      intro:
        'O repertório é a lista de músicas do evento, com a ordem e os tons combinados. Você prepara um rascunho e, quando estiver pronto, publica para a equipe.',
      topics: [
        {
          title: 'Montar e publicar',
          steps: [
            'Abra o evento e, no momento desejado, toque em “Adicionar música”.',
            'Escolha uma das sugestões ou use “Buscar no catálogo”.',
            'Confira a ordem, o tom e o capotraste de cada música.',
            'Toque em “Salvar rascunho”.',
            'Toque em “Publicar repertório” e confirme. Só então os músicos veem a lista.',
          ],
          tip: 'Mudou algo depois? Salve e publique de novo. Até lá, a equipe continua vendo a publicação anterior.',
        },
        {
          title: 'Anotar o que cada um faz',
          steps: [
            'Na música do repertório, abra as reticências e toque em “Anotações”.',
            'Em “Para quem”, escolha “Todos” ou uma função, como “Baixo”.',
            'Escreva, por exemplo, que o baixo entra só no refrão, e toque em “Guardar no rascunho”.',
            'Salve e publique o repertório. Só então a equipe lê.',
          ],
          tip: 'Cada anotação tem até 200 letras. Ela aparece também na cópia baixada, mas não no link do repertório, no PDF nem no PowerPoint.',
        },
        {
          title: 'Começar de uma lista pronta',
          text: '“Reaproveitar repertório” copia as músicas de outro evento do mesmo tipo. “Usar uma playlist” traz uma lista sua, nos eventos de lista livre. “Usar um repertório compartilhado” copia o de um link que você recebeu.',
        },
        {
          title: 'Imprimir ou projetar',
          steps: [
            'No repertório, toque em “Exportar”.',
            'Escolha “PDF” para imprimir ou enviar, ou “PowerPoint” para projetar.',
            'Escolha “Com cifra”, para os músicos, ou “Somente letra”, para a assembleia.',
          ],
          tip: 'O arquivo não acompanha mudanças. Exporte de novo se republicar o repertório.',
        },
      ],
    },
    {
      id: 'momentos-e-templates',
      title: 'Momentos e templates',
      intro:
        'Os momentos dividem o repertório em partes, como a entrada e a comunhão. Um template guarda essa divisão para você usar de novo.',
      topics: [
        {
          title: 'Montar os momentos antes das músicas',
          text: 'No repertório do retiro ou do casamento, toque em “Adicionar momento”, dê um nome e repita até completar a ordem. As músicas podem vir depois. O momento sem música fica só no rascunho: a equipe não o vê, e a tela avisa disso ao publicar.',
        },
        {
          title: 'Criar um template',
          steps: [
            'Em Perfil, abra “Templates de momentos” e toque em “Novo template”.',
            'Dê um nome e escolha o tipo: retiro, casamento ou missa. O de missa serve para ensaios. O tipo não muda depois.',
            'Adicione os momentos na ordem e toque em “Criar template”.',
          ],
          tip: 'Já tem um evento montado? No repertório dele, toque em “Salvar momentos como template”. Só os nomes dos momentos são guardados, sem as músicas.',
        },
        {
          title: 'Usar um template',
          steps: [
            'Abra o repertório de um retiro, casamento ou ensaio que ainda não tem momentos.',
            'Toque em “Começar com um template” e escolha um em “Meus” ou em “De todos”.',
            'Ajuste o que quiser e salve o rascunho.',
          ],
          tip: 'Mudar ou excluir um template não altera os eventos que já o usaram.',
        },
        {
          title: 'Compartilhar um template com todos',
          steps: [
            'Em Perfil, abra “Templates de momentos” e toque em “Compartilhar com todos” no template.',
            'Confira se não há nomes de pessoas, como os dos noivos, e toque em “Enviar para análise”.',
            'Acompanhe ali mesmo: “Em análise”, “Disponível para todos” ou “Recusado”, com o motivo da moderação.',
          ],
          tip: 'Só você vê os seus templates até a moderação aprovar, e o seu nome não aparece para os outros. Se mudar o template, toque em “Enviar atualização”. “Parar de compartilhar” o tira da lista de todos na hora.',
        },
        {
          title: 'Dividir um ensaio em momentos',
          text: 'No ensaio, “Começar com um template” aceita os de missa, retiro e casamento. As músicas que já estavam na lista ficam em “Sem momento”, o que serve também para o aquecimento. Para voltar à lista única, toque em “Tirar a divisão em momentos”: as músicas ficam.',
        },
        {
          title: 'Do ensaio à missa, ao retiro ou ao casamento',
          steps: [
            'Divida o ensaio em momentos e salve o rascunho.',
            'Nas reticências do ensaio, toque em “Transformar em missa”, ou no nome do tipo que ele prepara, para mudar o próprio evento.',
            'Para manter o ensaio na agenda, toque em “Criar missa a partir deste ensaio” e escolha a data.',
          ],
          tip: 'Transformar não pode ser desfeito. O ensaio que se repete, tem várias datas ou já começou só permite criar outro evento.',
        },
        {
          title: 'Mudar uma música de lugar',
          text: 'Nas reticências da música, toque em “Mudar momento” e escolha o destino. Ao remover um momento que tem músicas, você decide se elas ficam em “Sem momento” ou saem junto.',
        },
      ],
    },
    {
      id: 'escala',
      title: 'Escala de músicos',
      intro: 'A escala diz quem vai tocar e cantar em cada data, e em que função.',
      topics: [
        {
          title: 'Escalar a equipe',
          steps: [
            'Abra o evento e toque em “Escalar alguém”.',
            'Escolha a pessoa e marque as funções, como voz, violão ou som. Para outra função, escreva em “Outras funções”.',
            'Salve. A pessoa vê o convite no Início e recebe um aviso, se os ativou.',
          ],
          tip: 'Só escala quem gerencia eventos, e só entra na escala quem já é do ministério.',
        },
        {
          title: 'Responder à escala',
          text: 'No Início, em “Responda à escala”, toque em “Vou” ou “Não posso”. Você pode mudar a resposta até o evento começar. O motivo é opcional, e só você e quem gerencia os eventos leem.',
        },
      ],
    },
    {
      id: 'biblioteca',
      title: 'Biblioteca e cifras',
      intro: 'As cifras publicadas ficam na Biblioteca, para qualquer pessoa com conta.',
      topics: [
        {
          title: 'Encontrar uma música',
          text: 'Busque pelo título ou pelo artista. Você também pode filtrar por “Momento”, “Tempo litúrgico” e “Categoria”. Em Resenha/Fraternidade, o filtro é por “Gênero”, como rock, sertanejo ou reggae.',
        },
        {
          title: 'Mudar o tom e usar capotraste',
          steps: [
            'Abra a música e escolha o tom em “Tom para leitura”.',
            'Se usa capotraste, escolha a casa em “Capotraste”. A cifra passa a mostrar as formas que você toca.',
            'Para voltar, escolha o tom original e “Sem capotraste”.',
          ],
          tip: 'Isso muda só a sua leitura. O tom combinado no evento continua o mesmo.',
        },
        {
          title: 'Ver outras versões',
          text: 'Quando a música tem versões, o campo “Versões” mostra as de outros artistas, as simplificadas e as de riff. “Só a letra” esconde os acordes.',
        },
        {
          title: 'Contribuir com uma cifra',
          steps: [
            'Na Biblioteca, toque em “Contribuir com cifra”.',
            'Preencha os dados e escreva a cifra, com cada acorde entre colchetes antes da sílaba, como em [G]palavra. Se tiver um PDF com texto, um ChordPro ou um .txt, use “Importar arquivo”.',
            'Confira a prévia, confirme que tem autorização para compartilhar e toque em “Enviar para moderação”.',
          ],
          tip: 'A cifra só aparece na Biblioteca depois de aprovada. Achou um erro em uma cifra que você enviou? Abra a música e use “Propor correção”.',
        },
        {
          title: 'Avisar de um problema',
          text: 'Se o conteúdo for impróprio ou não tiver autorização, use “Denunciar música” na página dela.',
        },
      ],
    },
    {
      id: 'modo-musico',
      title: 'Modo músico',
      intro:
        'É a tela para tocar: letra grande, cifra no tom e a próxima música a um toque. A tela do aparelho fica acesa.',
      topics: [
        {
          title: 'Abrir',
          text: 'No evento com repertório publicado, toque em “Abrir modo músico”. Para uma música só, abra-a na Biblioteca e toque em “Abrir no modo músico”. Nas playlists funciona do mesmo jeito.',
        },
        {
          title: 'Tocar o repertório',
          steps: [
            'Use “Próxima” e “Anterior” para trocar de música. No navegador, um pedal que envie PageDown avança a cifra e, no fim dela, passa à próxima.',
            'Toque em “Rolar” para a cifra andar sozinha e em “Pausar” para parar.',
            'Se precisar, mude o tom; no navegador, pelo botão “Tom”. Só a sua tela muda. Use “Voltar ao tom do evento” para desfazer.',
          ],
        },
        {
          title: 'Tocar só um momento',
          text: 'Num repertório com momentos, como o de um retiro, use “Tocar momento” ou toque no título da música: “Próxima” e “Anterior” ficam só nas músicas daquele momento. Na última, o botão vira “Próximo momento”. Para mudar, toque na posição, no alto da tela, e escolha outro momento ou “Todo o repertório”.',
        },
        {
          title: 'Ajustar a leitura',
          text: 'Em “Ajustes de leitura” ficam o tamanho da letra, a velocidade da rolagem, o tema claro ou escuro e o que aparece na tela: acordes, desenhos dos acordes, riffs e dedilhados. O “Modo ensaio” mostra os links para ouvir a música. No navegador, a “Tela cheia” também fica ali, e a linha “Desenhos dos acordes”, acima da cifra, abre e recolhe os desenhos.',
        },
        {
          title: 'Mudar a forma de um acorde',
          text: 'Quando um desenho trouxer embaixo a contagem de formas, como Forma 1/5, toque nele para ver o mesmo acorde em outro lugar do braço. Depois da última forma, volta a primeira. O aparelho lembra a escolha em todas as músicas.',
        },
        {
          title: 'Cantar no tom certo',
          text: '“Dar o tom” toca o acorde do tom, para entrar à capela. “Tom para a minha voz” sugere os tons em que a melodia cabe na sua voz. No navegador, os dois e o capotraste ficam no botão “Tom”.',
        },
        {
          title: 'Ler as anotações da equipe',
          text: 'As anotações da equipe aparecem acima da cifra. Se você está na escala, a da sua função vem primeiro, em “Para você”. No navegador, as outras abrem com um toque.',
        },
        {
          title: 'Guardar um lembrete só seu',
          text: 'Toque em “Anotar para mim”; no navegador, é o lápis no alto da tela. Escreva e toque em “Salvar anotação”. Só você lê, e o lembrete acompanha a música em qualquer repertório ou playlist. Escrever e mudar pedem internet.',
        },
        {
          title: 'Tocar baixo',
          steps: [
            'Em “Ajustes de leitura”, troque “Instrumento” para “Baixo 4 cordas” ou “Baixo 5 cordas”.',
            'Toque a nota sublinhada de cada acorde. Em C/E, por exemplo, ela é o E.',
            'Veja nos desenhos onde ficam a tônica (T), a terça, a quinta e a oitava. A nota cheia é a do baixo.',
            'Para ampliar um desenho, toque no acorde, no aplicativo, ou passe o mouse sobre ele, no computador.',
          ],
          tip: 'A cifra aparece no tom que soa, mesmo que o violão use capotraste. O aparelho lembra a escolha; para voltar, escolha “Violão”.',
        },
      ],
    },
    {
      id: 'playlists',
      title: 'Playlists',
      intro: 'Listas pessoais para estudar ou tocar. Só você vê as suas.',
      topics: [
        {
          title: 'Montar uma playlist',
          steps: [
            'Em Playlists, toque em “Criar playlist” e dê um nome.',
            'Adicione músicas pela busca da própria lista ou, na página da música, com “Adicionar à playlist”.',
            'Em “Tom e capotraste”, guarde o ajuste de cada música.',
          ],
        },
        {
          title: 'Usar a playlist',
          text: 'Toque nela com “Abrir no modo músico”, baixe para usar sem internet ou transforme em evento com “Criar evento com esta playlist”. No evento, as músicas entram no tom original.',
        },
      ],
    },
    {
      id: 'sem-internet',
      title: 'Tocar sem internet',
      intro: 'Baixe antes de sair de casa. A cópia fica no aparelho e vale por até 7 dias.',
      topics: [
        {
          title: 'Preparar o aparelho',
          steps: [
            'Com internet, abra o evento ou Downloads e toque em “Baixar repertório”. Os eventos em que você toca como convidado também estão em Downloads. Na playlist, toque em “Baixar playlist”.',
            'Ative o modo avião, feche o Cecília e abra de novo.',
            'Abra a cópia e passe por duas ou três músicas. Se abriu, está pronto.',
          ],
          tip: 'Cada músico baixa no próprio aparelho. Não saia da conta antes de tocar: isso apaga as cópias.',
        },
        {
          title: 'O repertório mudou',
          text: 'Se a equipe publicar de novo, conecte-se e toque em “Atualizar download”. Para prolongar a validade, use “Renovar validade”.',
        },
      ],
    },
    {
      id: 'ministerio',
      title: 'Ministério',
      intro:
        'O ministério é a equipe: quem participa, o papel de cada pessoa e o que ela pode fazer.',
      topics: [
        {
          title: 'Convidar pessoas',
          steps: [
            'Em Ministério, vá até “Convites” e escolha o papel de quem vai entrar.',
            'Toque em “Gerar convite” e envie o link na hora: ele não aparece de novo.',
            'Quem abrir o link entra na conta e toca em “Entrar no ministério”.',
          ],
          tip: 'O mesmo link serve para várias pessoas e não vence. Para encerrá-lo, toque em “Revogar”.',
        },
        {
          title: 'Definir quem faz o quê',
          text: 'As permissões são “Gerenciar membros e permissões”, “Gerenciar eventos”, “Editar repertórios” e “Publicar repertórios”. Quem coordena decide quais cada papel tem. Quem não tem nenhuma vê os eventos e toca os repertórios publicados.',
          tip: 'Não achou um botão descrito aqui? Pode faltar a permissão. Fale com quem coordena.',
        },
        {
          title: 'Sair de um ministério',
          text: 'Abra o ministério e toque em “Sair do ministério”, no fim da tela. Você perde o acesso aos eventos e sai das escalas. Para voltar, precisa de um convite novo.',
          tip: 'Se só você administra, dê antes a outra pessoa um papel que gerencie membros.',
        },
      ],
    },
    {
      id: 'compartilhar',
      title: 'Compartilhar',
      intro: 'Há um link para cada situação. Escolha pelo que a outra pessoa precisa fazer.',
      topics: [
        {
          title: 'Fazer parte da equipe',
          text: 'Envie o convite do ministério. A pessoa passa a ver todos os eventos dele.',
        },
        {
          title: 'Tocar em um evento só',
          text: 'Use “Compartilhar evento”. Quem aceita vê aquele evento e o repertório publicado, sem entrar no ministério nem alterar nada.',
        },
        {
          title: 'Só ver as músicas',
          text: 'Em “Compartilhar o repertório”, toque em “Gerar link”. Qualquer pessoa com o link abre a última publicação, mesmo sem conta. Local e membros não aparecem. “Parar de compartilhar” desativa os links.',
        },
        {
          title: 'Mostrar uma música',
          text: 'Na página dela, use “Compartilhar link da música”. Quem recebe precisa ter conta para abrir a cifra.',
        },
        {
          title: 'Enviar com a explicação pronta',
          text: 'Todo link vai com um texto que diz o que é e o que fazer com ele. Envie por “WhatsApp” ou “Telegram”, ou use “Copiar mensagem” para colar onde quiser. No Instagram, toque em “Copiar e abrir Instagram” e cole na conversa.',
        },
        {
          title: 'Indicar o app',
          text: 'Em Perfil, use “Indicar o Cecília” para enviar a página de apresentação. Esse link não dá acesso ao seu ministério nem aos seus repertórios.',
        },
      ],
    },
    {
      id: 'calendario',
      title: 'Calendário litúrgico',
      intro: 'Mostra o dia e a cor litúrgica ao lado dos eventos do ministério.',
      topics: [
        {
          title: 'Consultar uma data',
          text: 'Toque em um dia para ver a celebração e os eventos. Quem pode criar eventos encontra ali “Criar evento nesta data”.',
        },
        {
          title: 'Festas como no Brasil',
          text: 'O calendário segue o Brasil: Epifania, Ascensão, São Pedro e São Paulo, Assunção e Todos os Santos passam para o domingo, e Nossa Senhora Aparecida é celebrada em 12 de outubro. As sugestões de músicas para a missa acompanham essas datas.',
          tip: 'As datas são calculadas pelo app e ainda não passaram por revisão litúrgica. Padroeiros e festas próprias da diocese não aparecem. Confirme com a sua paróquia.',
        },
      ],
    },
    {
      id: 'afinador-e-metronomo',
      title: 'Afinador e metrônomo',
      intro: 'Os dois funcionam no aparelho. O som do microfone não é gravado nem enviado.',
      topics: [
        {
          title: 'Afinar o instrumento',
          steps: [
            'Abra o Afinador e permita o uso do microfone.',
            'Escolha em “Instrumento” entre violão e guitarra, baixo, cavaquinho, ukulele e violino, ou use “Cromático” para qualquer nota.',
            'Toque uma corda por vez e siga “Aperte a corda” ou “Afrouxe a corda” até aparecer “Afinado”.',
          ],
        },
        {
          title: 'Marcar o andamento',
          text: 'No Metrônomo, ajuste o número ou use “Marcar com toques”, tocando no ritmo da música. Escolha as “Batidas por compasso” e toque em “Começar”.',
        },
      ],
    },
    {
      id: 'treino-vocal',
      title: 'Treino vocal',
      intro:
        'Exercícios para aquecer e desenvolver a voz. Se doer ou incomodar, pare e descanse a voz.',
      topics: [
        {
          title: 'Aquecer antes de cantar',
          text: 'Em “Aquecer e descansar”, escolha uma rotina. “Antes do evento” e “Rápido” preparam a voz; “Desaquecer” serve para depois de cantar.',
        },
        {
          title: 'Evoluir aos poucos',
          text: 'Em “Evoluir a voz” há trilhas de extensão, afinação, sustentação, vibrato, passagem e salmo. Bastam alguns treinos por semana, com a voz já aquecida.',
        },
        {
          title: 'Encaixar os exercícios na sua voz',
          text: 'Em “Minha extensão”, meça com o microfone ou informe a nota mais grave e a mais aguda que saem com conforto. Nos exercícios, “Usar o microfone” diz se a nota está no lugar.',
        },
      ],
    },
    {
      id: 'perfil',
      title: 'Perfil, avisos e conta',
      intro: 'O que é seu fica no Perfil.',
      topics: [
        {
          title: 'Receber avisos',
          steps: [
            'Em Perfil, ative os avisos em cada aparelho: “Ativar neste aparelho”, no aplicativo, ou “Ativar neste navegador”, no navegador, dentro de “Notificações”.',
            'Escolha quais quer receber: “Lembrar de publicar o repertório”, “Avisar antes do início” e “Avisar sobre a escala”.',
          ],
          tip: 'No iPhone e no iPad, os avisos ainda não chegam pelo navegador.',
        },
        {
          title: 'Mudar a aparência',
          text: 'Em Perfil, escolha o tema claro ou escuro e as cores. A escolha vale para aquele aparelho.',
        },
        {
          title: 'Cuidar do acesso',
          text: 'Esqueceu a senha? Na tela de entrada, toque em “Esqueci a senha” e siga o link do e-mail. Em Perfil, você pode entrar também com o Google, sair da conta ou excluí-la.',
        },
        {
          title: 'Ajudar a manter o app',
          aboutSupport: true,
          steps: [
            'Abra “Apoiar o Cecília”, no menu lateral ou em Perfil.',
            'No aplicativo do seu banco, leia o QR Code. Se o banco estiver no mesmo aparelho, toque em “Copiar Pix do Cecília” e cole em Pix Copia e Cola.',
            'Escolha o valor e confira o nome de quem recebe antes de confirmar.',
          ],
          tip: 'O Cecília é gratuito, e contribuir é voluntário: nada muda na sua conta. A mesma tela traz, à parte, o Pix da Aliança de Misericórdia, parceira do Cecília. Essa doação vai direto para ela.',
        },
      ],
    },
    {
      id: 'duvidas',
      title: 'Dúvidas comuns',
      intro: 'O que conferir quando algo não sai como você esperava.',
      topics: [
        {
          title: 'O evento não aparece',
          text: 'Confira o seletor com o nome do ministério, no Início ou no menu lateral. O evento pode estar em outro ministério ou no seu espaço.',
        },
        {
          title: 'A equipe não vê o repertório',
          text: 'Salvar guarda só o rascunho. Toque também em “Publicar repertório”.',
        },
        {
          title: 'A anotação da equipe não aparece',
          text: 'Ela só chega à equipe depois de salvar e publicar o repertório. Quem baixou a cópia antes precisa tocar em “Atualizar download”.',
        },
        {
          title: 'O momento sumiu depois de publicar',
          text: 'Momento sem música não é publicado. Escolha ao menos uma música para ele e publique de novo. No rascunho, ele continua lá.',
        },
        {
          title: 'Não consigo editar ou publicar',
          text: 'Editar e publicar são permissões separadas. Peça a quem coordena para conferir o seu papel.',
        },
        {
          title: 'O tom está diferente do combinado',
          text: 'Você pode ter mudado o tom só na sua tela. No modo músico, toque em “Voltar ao tom do evento”.',
        },
        {
          title: 'O microfone não funciona',
          text: 'Permita o microfone nas configurações do aparelho ou nas permissões do site, e feche outros apps que o estejam usando.',
        },
        {
          title: 'O link não abre',
          text: 'Ele pode ter sido desativado, ou o evento pode ter terminado ou sido cancelado. Peça um link novo a quem enviou.',
        },
        {
          title: 'Apareceu um código de suporte',
          text: 'Anote o código, o horário e o que você estava fazendo, e informe ao relatar a falha. Nunca envie a sua senha.',
        },
      ],
    },
  ],
};
