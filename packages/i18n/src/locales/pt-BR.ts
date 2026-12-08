import type {
  AuditAction,
  Capability,
  Entitlement,
  EventStatus,
  EventType,
  LiturgicalColorName,
  LiturgicalMoment,
  LiturgicalSeason,
  SongStatus,
  SuggestionReason,
} from '@missa/domain';

/**
 * Catálogo em português, referência dos demais: o tipo `Messages` sai dele. Um idioma que
 * não tiver todos os textos não compila.
 */
export const ptBR = {
  moments: {
    entrance: 'Entrada',
    penitential: 'Ato penitencial',
    gloria: 'Glória',
    psalm: 'Salmo',
    gospel_acclamation: 'Aclamação ao Evangelho',
    offertory: 'Ofertório',
    holy: 'Santo',
    lamb_of_god: 'Cordeiro de Deus',
    communion: 'Comunhão',
    thanksgiving: 'Ação de graças',
    final: 'Final',
  } satisfies Record<LiturgicalMoment, string>,
  seasons: {
    advent: 'Advento',
    christmas: 'Natal',
    ordinary: 'Tempo Comum',
    lent: 'Quaresma',
    triduum: 'Tríduo Pascal',
    easter: 'Tempo Pascal',
  } satisfies Record<LiturgicalSeason, string>,
  liturgicalColors: {
    green: 'Verde',
    purple: 'Roxo',
    white: 'Branco',
    red: 'Vermelho',
    rose: 'Rosa',
  } satisfies Record<LiturgicalColorName, string>,
  capabilities: {
    manage_members: 'Gerenciar membros e permissões',
    manage_events: 'Gerenciar eventos',
    manage_setlists: 'Editar repertórios',
    publish_setlists: 'Publicar repertórios',
  } satisfies Record<Capability, string>,
  eventTypes: {
    mass: 'Missa',
    rehearsal: 'Ensaio',
    retreat: 'Retiro',
  } satisfies Record<EventType, string>,
  eventStatuses: {
    scheduled: 'Agendado',
    cancelled: 'Cancelado',
  } satisfies Record<EventStatus, string>,
  songStatuses: {
    published: 'Publicada',
    pending: 'Em moderação',
    rejected: 'Recusada',
    removed: 'Retirada',
  } satisfies Record<SongStatus, string>,
  auditActions: {
    'version-approved': 'Cifra aprovada',
    'version-rejected': 'Cifra recusada',
    'song-taken-down': 'Música retirada',
    'reports-dismissed': 'Denúncias arquivadas',
    'links-changed': 'Links alterados',
  } satisfies Record<AuditAction, string>,
  suggestionReasons: {
    moment: 'Indicada para o momento',
    season: 'Adequada ao tempo litúrgico',
    celebration: 'Marcada para esta celebração',
  } satisfies Record<SuggestionReason, string>,
  entitlements: {
    core_journey: 'Preparar e publicar repertórios',
    public_catalog: 'Biblioteca pública de cifras autorizadas',
    liturgy: 'Calendário litúrgico e sugestões',
    offline: 'Acesso offline ao repertório baixado',
    export: 'Exportação',
    auto_scroll: 'Rolagem automática',
    advanced_organization: 'Organização em escala',
    personalization: 'Personalização avançada',
  } satisfies Record<Entitlement, string>,
  /** O que as telas dizem de um calendário que ninguém conferiu ainda (ADR-023). */
  unreviewedCalendarNote:
    'Calculado e ainda não revisado. Não inclui datas nem transferências próprias do Brasil ou da diocese: o domingo celebrado pode ser outro.',

  /** Erros da API, ditos a quem usa. */
  errors: {
    generic: {
      title: 'Algo deu errado',
      message: 'Não foi possível concluir agora. Tente de novo em instantes.',
    },
    offline: {
      title: 'Sem conexão',
      message: 'Verifique a internet e tente de novo. Repertórios baixados continuam disponíveis.',
    },
    /** Sem prometer downloads: nas telas de acesso e no modo real não há o que oferecer. */
    offlineWithoutDownloads: 'Verifique a internet e tente de novo.',
    forbidden: {
      title: 'Sem permissão',
      message: 'Seu papel neste ministério não permite esta ação. Fale com a coordenação.',
    },
    unauthorized: { title: 'Sessão encerrada', message: 'Entre novamente para continuar.' },
    notFound: { title: 'Não encontrado', message: 'O conteúdo não existe ou foi retirado.' },
    conflict: {
      title: 'Os dados mudaram',
      message:
        'Outra pessoa alterou este conteúdo ou a regra não permite a mudança. Recarregue e tente de novo.',
    },
    linkRejectedTitle: 'Link não aceito',
    transpositionNotAllowed: {
      title: 'Tom não permitido',
      message: 'A autorização desta música não permite mudar o tom.',
    },
    validation: {
      title: 'Confira os dados',
      message: 'Há campos obrigatórios vazios ou inválidos.',
    },
    rateLimited: {
      title: 'Muitas tentativas',
      message: 'Aguarde alguns minutos antes de tentar de novo.',
    },
    unavailable: {
      title: 'Ainda não disponível',
      message: 'Este recurso ainda não está ligado à API.',
    },
  },
  auth: {
    enterTitle: 'Entrar',
    entering: 'Entrando…',
    demoAccounts: 'Contas de demonstração',
    enterAs: (name: string) => `Entrar como ${name}`,
    createAccount: 'Criar conta',
    creatingAccount: 'Criando…',
    forgotPassword: 'Esqueci a senha',
    haveAccount: 'Já tem conta?',
    name: 'Nome',
    passwordHint: (minimum: number) => `Mínimo de ${minimum} caracteres.`,
    recoverTitle: 'Recuperar senha',
    sendInstructions: 'Enviar instruções',
    instructionsSent: 'Se houver uma conta com este e-mail, ela receberá as instruções.',
    sendingSimulated: 'Envio simulado: nenhum e-mail é enviado no protótipo.',
    backToSignIn: 'Voltar para o login',
    resetTitle: 'Redefinir senha',
    newPassword: 'Nova senha',
    repeatNewPassword: 'Repita a nova senha',
    passwordsDiffer: 'As senhas não são iguais.',
    saveNewPassword: 'Salvar nova senha',
    passwordChanged: 'Senha alterada. As sessões abertas foram encerradas: entre com a nova senha.',
    incompleteLink: 'Este link está incompleto. Abra o link do e-mail de novo ou peça outro.',
    askNewLink: 'Pedir um novo link',
    simulatedInBrowser: 'Login simulado: nenhuma conta real é criada e nada sai deste navegador.',
    simulatedOnDevice: 'Login simulado: nenhuma conta real é criada e nada sai deste aparelho.',
    continueWithGoogle: 'Continuar com Google',
    /** Papel exibido ao lado das contas de demonstração do protótipo. */
    demoRoles: {
      'user-ana': 'coordenação',
      'user-bruno': 'músico',
      'user-carla': 'vocal e moderação',
    },
    invalidCredentials: 'E-mail ou senha inválidos.',
    emailTaken: 'Já existe uma conta com este e-mail.',
    passwordTooShort: (minimum: number) => `Use pelo menos ${minimum} caracteres.`,
    passwordTooLong: (maximum: number) => `Use no máximo ${maximum} caracteres.`,
    invalidResetLink: 'Este link não é mais válido. Peça um novo em "Esqueci a senha".',
    invalidInvitation:
      'Este convite não é válido: ele expirou, foi revogado ou já foi usado. Peça um novo à coordenação.',
    google: {
      failed: 'Não foi possível continuar com Google. Tente de novo ou use e-mail e senha.',
      play_services: 'Atualize ou ative o Google Play Services para continuar com Google.',
      no_account: 'Adicione uma conta Google ao aparelho e tente de novo.',
      email_in_use:
        'Já existe uma conta com este e-mail. Entre com e-mail e senha; se não lembrar a senha, use “Esqueci a senha”.',
      invalid_google_credential: 'O Google não confirmou sua conta. Tente de novo.',
      google_sign_in_unavailable: 'A entrada com Google está indisponível. Use e-mail e senha.',
    },
  },
  account: {
    signOut: 'Sair da conta',
    signedInAs: (email: string) => `Você entrou como ${email}.`,
    deleteMine: 'Excluir minha conta',
    deletionWarning: (days: number) =>
      `Sua conta sai dos ministérios agora e os dados pessoais são apagados depois de ${days} dias. Se você entrar de novo antes disso, o pedido é cancelado. Repertórios e eventos continuam no ministério, sem o seu nome.`,
    yourPassword: 'Sua senha',
    googleOnlyHint: 'Se você entra só com o Google, deixe em branco.',
    confirmDeletion: 'Confirmar exclusão',
    deletionSimulated: 'Na demonstração, a exclusão é simulada: nada é apagado.',
    deletionRequested: 'Pedido de exclusão registrado',
    cancelWithin: (days: number) => `Para cancelar, entre de novo em até ${days} dias.`,
    wrongPassword: 'Senha incorreta.',
    lastAdministrator:
      'Você é a única pessoa que administra um ministério com outros membros, contando quem pediu exclusão e ainda pode voltar. Passe a administração a alguém antes de excluir a conta.',
    tooManyAttempts: 'Muitas tentativas. Aguarde alguns minutos.',
    deletionFailed: 'Não foi possível pedir a exclusão. Verifique a conexão e tente de novo.',
    signOutFailed: 'Não foi possível sair. Verifique a conexão e tente de novo.',
  },
  ministries: {
    lastAdmin: 'É preciso manter ao menos um administrador no ministério.',
  },
  /** Onde ouvir a música (BR19). */
  media: {
    needsNetwork: 'A mídia precisa de internet.',
    openIn: (service: string) => `Abrir no ${service}`,
    openFailed: (service: string) => `Não foi possível abrir o ${service}. Tente de novo.`,
    invalidLink: {
      youtube: 'Use um link https de vídeo do YouTube.',
      spotify: 'Use um link https de faixa do Spotify.',
    },
  },
  chords: {
    diagnosticLine: (line: number, problem: string) => `Linha ${line}: ${problem}.`,
    diagnostics: {
      'unclosed-chord': 'colchete de acorde aberto sem fechamento',
      'unrecognized-chord': 'acorde não reconhecido; ele será mostrado como anotação',
      'malformed-directive': 'diretiva sem fechamento de chave',
      'unknown-directive': 'diretiva desconhecida, ignorada',
      'invalid-key': 'tom inválido em {key}',
      'unexpected-section-end': 'fim de seção sem início correspondente',
      'unclosed-section': 'seção aberta sem fechamento',
    },
  },
  submission: {
    missingTitle: 'Informe o título.',
    missingArtist: 'Informe o artista ou autor.',
    missingSheet: 'Escreva a cifra.',
    brokenSheet: 'Corrija os erros da cifra antes de enviar.',
    missingAuthorization: 'Confirme a autorização para enviar.',
  },
  sheetImport: {
    tooLarge: 'O arquivo passa de 5 MB. Escolha um PDF menor.',
    unreadable: (name: string) => `Não foi possível ler "${name}" como PDF.`,
    protected: (name: string) =>
      `"${name}" está protegido por senha. Remova a proteção e tente de novo.`,
    failed: (name: string) => `Não foi possível importar "${name}". Tente de novo.`,
    noText: (name: string) =>
      `"${name}" não tem texto selecionável. PDFs digitalizados, feitos de imagens, não podem ser lidos.`,
    noChords: (name: string) =>
      `Nenhum acorde reconhecido em "${name}": o texto entrou como letra. Confira antes de enviar.`,
    imported: (name: string) =>
      `Cifra importada de "${name}". Confira acordes e letra na prévia antes de enviar.`,
  },
  downloads: {
    failures: {
      network: 'Sem conexão para baixar.',
      integrity: 'O arquivo chegou incompleto e foi descartado.',
      storage: 'Não foi possível gravar no aparelho (espaço ou permissão).',
      access_revoked: 'Seu acesso a este repertório foi retirado.',
      content_withdrawn:
        'Uma música deste repertório foi retirada e a cópia foi apagada. Baixe de novo para ter a versão atual.',
    },
    accessRevokedNotice: (eventTitle: string) =>
      `Seu acesso a "${eventTitle}" foi retirado. A cópia foi apagada deste aparelho.`,
    contentWithdrawnNotice: (eventTitle: string) =>
      `Uma música de "${eventTitle}" foi retirada. A cópia foi apagada deste aparelho; baixe de novo para ter o repertório sem ela.`,
  },
  events: {
    timezones: {
      'America/Sao_Paulo': 'Brasília (UTC−3)',
      'America/Manaus': 'Manaus (UTC−4)',
      'America/Rio_Branco': 'Rio Branco (UTC−5)',
      'America/Noronha': 'Fernando de Noronha (UTC−2)',
    },
    missingTitle: 'Informe o título.',
    missingDate: 'Informe a data.',
    missingTime: 'Informe o horário.',
    missingLocation: 'Informe o local.',
    missingEndDate: 'Informe a data de término.',
    endDateBeforeStart: 'O término não pode ser antes do início.',
    missingEndTime: 'Informe o horário de término.',
    endBeforeStart: 'O término deve ser depois do início.',
    /** Período de um retiro, do primeiro ao último dia. */
    period: (first: string, last: string) => `${first} a ${last}`,
    hoursWithEnd: (start: string, end: string) => `${start}, término às ${end}`,
    locationHint:
      'Escolha um local já usado ou digite um novo. Se dois tiverem o mesmo nome, acrescente o bairro, como "Salão paroquial — Santa Luzia".',
    locationsUnavailable: 'Sugestões indisponíveis agora. Você pode digitar o local.',
    suggestedLocations: (count: number) =>
      count === 1 ? '1 local sugerido' : `${count} locais sugeridos`,
  },
  moderation: {
    missingReason: 'Informe o motivo.',
    /** O registro da autorização, como a moderação o lê. */
    rights: {
      notRecorded: 'Não registrado',
      worldwide: 'Mundo todo',
      display: 'Exibição da letra e da cifra',
      transposition: 'Transposição',
      offline: 'Cópia offline',
      pdfExport: 'Exportação em PDF',
      noTerm: 'Sem prazo definido',
      until: (date: string) => `Até ${date}`,
    },
    /** O que falta ao aprovar. */
    approval: {
      grantor: 'Informe quem autorizou.',
      evidence: 'Informe a evidência da autorização.',
      attribution: 'Informe a atribuição exigida.',
      territory: 'Informe o território: códigos de país, como BR, ou "mundo".',
      missingExpiry: 'Informe a validade ou marque "Sem prazo definido".',
      invalidDate: 'Use a data no formato AAAA-MM-DD.',
      expired: 'A validade já passou.',
      display: 'Confirme que a autorização cobre a exibição da letra e da cifra.',
    },
  },

  /** Palavras que se repetem pelas telas. */
  common: {
    appName: 'Missa Música',
    email: 'E-mail',
    password: 'Senha',
    saving: 'Salvando…',
    back: 'Voltar',
    close: 'Fechar',
    tryAgain: 'Tentar de novo',
    loading: 'Carregando',
    mock: 'Mock',
    prototype: 'Protótipo',
  },
  navigation: {
    calendar: 'Calendário',
    downloads: 'Downloads',
    plans: 'Planos',
    moderation: 'Moderação',
    ministries: 'Ministérios',
  },
  onboarding: {
    firstSteps: 'Primeiros passos',
    welcome: 'Bem-vindo ao Missa Música',
    introduction:
      'Para preparar repertórios, crie um ministério ou entre em um com o código de convite.',
    otherMinistry: 'Outro ministério',
    createMinistry: 'Criar ministério',
    creatorRole: 'Você será a coordenação, com todas as permissões.',
    ministryName: 'Nome do ministério',
    missingMinistryName: 'Informe o nome do ministério.',
    joinTitle: 'Entrar com convite',
    /** Seguido do código de demonstração. */
    tryTheCode: 'Para testar, use o código',
    invitationCode: 'Código do convite',
    joinMinistry: 'Entrar no ministério',
  },
  profile: {
    title: 'Perfil',
    account: 'Conta',
    preferences: 'Preferências deste aparelho',
    theme: 'Tema do aplicativo',
    themes: { system: 'Do sistema', light: 'Claro', dark: 'Escuro' },
    colors: 'Cores',
    palettes: {
      orange: 'Laranja quente',
      green: 'Verde vivo',
      teal: 'Azul-petróleo',
      classic: 'Clássico',
    },
    showChords: 'Mostrar acordes no modo músico',
    moreSections: 'Mais seções',
  },
  /** A página pública sobre a exclusão de conta (ADR-022). */
  deletionPage: {
    title: 'Excluir sua conta',
    requested: (days: number) =>
      `Pedido registrado. Seus dados serão apagados em ${days} dias. Se você entrar de novo antes disso, o pedido é cancelado.`,
    howTitle: 'Como pedir',
    how: 'Entre na sua conta, abra o Perfil e escolha “Excluir minha conta”. No aplicativo, o caminho é o mesmo.',
    /** Antes e depois do link "Esqueci a senha". */
    googleBefore: 'Se você entra só com o Google e não tem o aplicativo, use',
    googleAfter: 'com o mesmo e-mail para criar uma senha e entrar aqui.',
    whatTitle: 'O que acontece',
    leavesMinistries: 'Sua conta sai dos ministérios e todas as sessões são encerradas na hora.',
    copiesErased:
      'As cópias baixadas são apagadas do aparelho em que você pede. Nos outros, quando o app se conectar, se a sessão ainda estiver aberta.',
    dataErased: (days: number) => `Nome, e-mail e senha são apagados depois de ${days} dias.`,
    contentStays: 'Repertórios e eventos continuam no ministério, sem o seu nome.',
    recordsKept:
      'Registros de autorização das músicas e de moderação são guardados enquanto a música estiver publicada e por mais 5 anos, mesmo depois da exclusão.',
    signInToRequest: 'Entrar para pedir a exclusão',
  },
  /** Painel só da demonstração. */
  prototypeTools: {
    title: 'Ferramentas do protótipo',
    shortTitle: 'Ferramentas',
    explanation: 'Simulam situações do servidor para validar estados da interface.',
    accountInUse: 'Conta em uso',
    simulateOffline: 'Simular sem conexão',
    emptyCatalog: 'Catálogo vazio',
    failNextCall: 'Fazer a próxima chamada falhar',
    failures: {
      none: 'Nenhuma',
      server: 'Erro do servidor',
      forbidden: 'Sem permissão',
      conflict: 'Conflito de edição',
    },
    restore: 'Restaurar dados fictícios',
  },
};
