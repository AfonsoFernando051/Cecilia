import { ptBRManual } from './pt-BR-manual';
import type {
  AuditAction,
  Capability,
  EventStatus,
  EventType,
  InvitationStatus,
  LiturgicalColorName,
  LiturgicalMoment,
  LiturgicalSeason,
  NamedMomentsEvent,
  RosterAnswer,
  RosterFunction,
  SongStatus,
  SongGenre,
  SongTheme,
  SuggestionReason,
  TemplateAuditAction,
} from '@missa/domain';

/** Nomes das notas lidos pelo leitor de tela, de Dó (0) a Si (11). */
const spokenPitchClasses = [
  'Dó',
  'Dó sustenido',
  'Ré',
  'Ré sustenido',
  'Mi',
  'Fá',
  'Fá sustenido',
  'Sol',
  'Sol sustenido',
  'Lá',
  'Lá sustenido',
  'Si',
] as const;

const spokenLetters: Readonly<Record<string, string>> = {
  C: 'Dó',
  D: 'Ré',
  E: 'Mi',
  F: 'Fá',
  G: 'Sol',
  A: 'Lá',
  B: 'Si',
};
const spokenAccidentals: Readonly<Record<string, string>> = { '#': ' sustenido', b: ' bemol' };

/** Tom por extenso, com o acidente que a tela mostra: "Ab" é "Lá bemol maior". */
function spokenKey(key: string): string {
  const tonic = `${spokenLetters[key.charAt(0)] ?? ''}${spokenAccidentals[key.charAt(1)] ?? ''}`;
  return `${tonic} ${key.endsWith('m') ? 'menor' : 'maior'}`;
}

/**
 * Catálogo em português, referência dos demais: o tipo `Messages` sai dele. Um idioma que
 * não tiver todos os textos não compila.
 */
/** Os dias da semana nas frases da repetição, do domingo (0) ao sábado (6). */
const ptBRWeekdays = [
  'domingo',
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
] as const;

/** Nome do grau da nota no acorde; a oitava é a tônica uma oitava acima. */
const BASS_DEGREES: Readonly<Record<number, string>> = {
  1: 'tônica',
  2: 'segunda',
  3: 'terça',
  4: 'quarta',
  5: 'quinta',
  6: 'sexta',
  7: 'sétima',
  8: 'oitava',
};

export const ptBR = {
  /** Idioma de datas, horas e ordenação; não é texto de tela. */
  locale: 'pt-BR',
  moments: {
    entrance: 'Entrada',
    penitential: 'Ato penitencial',
    gloria: 'Glória',
    psalm: 'Salmo',
    gospel_acclamation: 'Aclamação ao Evangelho',
    offertory: 'Ofertório',
    holy: 'Santo',
    amen: 'Amém',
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
  /** Categorias de uma música: a missa, as dos retiros e a Resenha/Fraternidade. */
  themes: {
    mass: 'Missa',
    animation: 'Animação',
    adoration: 'Adoração',
    moments: 'Momentos',
    holy_spirit: 'Espírito Santo',
    our_lady: 'Nossa Senhora',
    fellowship: 'Resenha/Fraternidade',
  } satisfies Record<SongTheme, string>,
  /** Gêneros das músicas de Resenha/Fraternidade. */
  genres: {
    mpb: 'MPB',
    rock: 'Rock',
    pop: 'Pop',
    sertanejo: 'Sertanejo',
    reggae: 'Reggae',
    samba: 'Samba/Pagode',
    forro: 'Forró',
    axe: 'Axé',
    rap: 'Rap',
  } satisfies Record<SongGenre, string>,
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
    'praise-adoration': 'Louvor/adoração',
    fellowship: 'Resenha/Fraternidade',
    novena: 'Novena',
    wedding: 'Casamento',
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
    'tags-changed': 'Momentos, tempos e categorias alterados',
  } satisfies Record<AuditAction, string>,
  templateAuditActions: {
    'template-approved': 'Template aprovado',
    'template-rejected': 'Template recusado',
    'template-taken-down': 'Template retirado',
  } satisfies Record<TemplateAuditAction, string>,
  suggestionReasons: {
    moment: 'Indicada para o momento',
    season: 'Adequada ao tempo litúrgico',
    celebration: 'Marcada para esta celebração',
  } satisfies Record<SuggestionReason, string>,
  /** O que as telas dizem de um calendário que ninguém conferiu ainda (ADR-023). */
  /** O aviso do calendário calculado: a linha curta, sempre à vista, e o porquê, ao abrir. */
  unreviewedCalendar: {
    summary: 'Calculado e ainda não revisado',
    detail:
      'Segue as transferências do Brasil para o domingo, mas não inclui padroeiros nem datas próprias da diocese: a celebração pode ser outra.',
    more: 'Por quê?',
  },

  /** Erros da API, ditos a quem usa. */
  errors: {
    supportCode: 'Código de suporte',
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
    validation: {
      title: 'Confira os dados',
      message: 'Há campos obrigatórios vazios ou inválidos.',
    },
    rateLimited: {
      title: 'Muitas tentativas',
      message: 'Aguarde alguns minutos antes de tentar de novo.',
    },
  },
  auth: {
    enterTitle: 'Entrar',
    /** Texto alternativo do medalhão, o ícone completo do aplicativo. */
    iconDescription: 'Ícone do Cecília: Santa Cecília ao órgão',
    highlightsLabel: 'O que o Cecília faz',
    highlights: {
      setlists: {
        title: 'Repertório de cada celebração',
        text: 'Monte, publique e avise o ministério.',
      },
      keys: { title: 'Cifras no tom certo', text: 'Tom e capotraste ajustados para você.' },
      offline: { title: 'Funciona sem internet', text: 'Baixe antes da missa e toque no altar.' },
    },
    entering: 'Entrando…',
    demoAccounts: 'Contas de demonstração',
    enterAs: (name: string) => `Entrar como ${name}`,
    createAccount: 'Criar conta',
    creatingAccount: 'Criando…',
    forgotPassword: 'Esqueci a senha',
    haveAccount: 'Já tem conta?',
    name: 'Nome',
    passwordHint: (minimum: number) => `Mínimo de ${minimum} caracteres.`,
    repeatPassword: 'Confirme a senha',
    showPassword: (field: string) => `Mostrar: ${field}`,
    hidePassword: (field: string) => `Ocultar: ${field}`,
    recoverTitle: 'Recuperar senha',
    recoverIntro: (minutes: number) =>
      `Digite o e-mail da sua conta. Enviaremos um link para criar uma nova senha, válido por ${minutes} minutos.`,
    sendInstructions: 'Enviar instruções',
    instructionsSent: 'Enviamos o link. Confira sua caixa de entrada.',
    accountNotFound: 'Não encontramos uma conta com este e-mail.',
    emailNotSent: 'Não conseguimos enviar o e-mail agora. Tente de novo em alguns minutos.',
    sendingSimulated: 'Envio simulado: nenhum e-mail é enviado na demonstração.',
    backToSignIn: 'Voltar para o login',
    resetTitle: 'Redefinir senha',
    newPassword: 'Nova senha',
    repeatNewPassword: 'Repita a nova senha',
    passwordsDiffer: 'As senhas não são iguais.',
    saveNewPassword: 'Salvar nova senha',
    passwordChanged:
      'Senha alterada. As sessões abertas foram encerradas: entre com a nova senha. Se você tinha conectado uma conta Google no Perfil, conecte-a de novo.',
    incompleteLink: 'Este link está incompleto. Abra o link do e-mail de novo ou peça outro.',
    askNewLink: 'Pedir um novo link',
    simulatedInBrowser: 'Login simulado: nenhuma conta real é criada e nada sai deste navegador.',
    simulatedOnDevice: 'Login simulado: nenhuma conta real é criada e nada sai deste aparelho.',
    continueWithGoogle: 'Continuar com Google',
    or: 'ou',
    /** Papel exibido ao lado das contas de demonstração. */
    demoRoles: {
      'user-ana': 'coordenação',
      'user-bruno': 'músico',
      'user-carla': 'vocal e moderação',
    },
    invalidCredentials: 'E-mail ou senha inválidos.',
    emailTaken: 'Já existe uma conta com este e-mail.',
    nameRequired: 'Informe seu nome.',
    emailRequired: 'Informe o e-mail.',
    emailInvalid: 'Confira o e-mail: use o formato nome@exemplo.com.',
    passwordRequired: 'Informe a senha.',
    confirmationRequired: 'Repita a senha.',
    passwordTooShort: (minimum: number) => `Use pelo menos ${minimum} caracteres.`,
    passwordTooLong: (maximum: number) => `Use no máximo ${maximum} caracteres.`,
    invalidResetLink: 'Este link não é mais válido. Peça um novo em "Esqueci a senha".',
    invalidInvitation:
      'Este convite não é válido: ele expirou, foi revogado ou já foi usado. Peça um novo à coordenação.',
    invitationBeforeLeaving:
      'Este convite é de antes da sua saída do ministério. Peça um novo à coordenação.',
    google: {
      failed: 'Não foi possível continuar com Google. Tente de novo ou use e-mail e senha.',
      play_services: 'Atualize ou ative o Google Play Services para continuar com Google.',
      no_account: 'Adicione uma conta Google ao aparelho e tente de novo.',
      email_in_use:
        'Já existe uma conta com este e-mail. Entre com e-mail e senha e, no Perfil, vincule o Google para entrar também por ele. Se não lembrar a senha, use “Esqueci a senha”.',
      google_already_linked:
        'Esta conta Google já está vinculada a outra conta de Cecília. Use outra conta Google.',
      google_already_in_account: 'Sua conta já tem uma conta Google vinculada.',
      invalid_google_credential: 'O Google não confirmou sua conta. Tente de novo.',
      google_sign_in_unavailable: 'A entrada com Google está indisponível. Use e-mail e senha.',
    },
  },
  account: {
    signOut: 'Sair da conta',
    deleteMine: 'Excluir minha conta',
    deletionWarning: (days: number) =>
      `Sua conta sai dos ministérios agora e os dados pessoais são apagados depois de ${days} dias. Se você entrar de novo antes disso, o pedido é cancelado. Repertórios e eventos continuam no ministério, sem o seu nome. O que está no seu espaço pessoal é apagado junto.`,
    /** O mesmo aviso em partes curtas, no diálogo da web. */
    deletionSteps: {
      now: { when: 'Agora:', what: 'sua conta sai dos ministérios.' },
      later: (days: number) => ({
        when: `Em ${days} dias:`,
        what: 'seus dados pessoais e o que está no seu espaço são apagados.',
      }),
      staying: {
        when: 'O que fica:',
        what: 'repertórios e eventos continuam no ministério, sem o seu nome.',
      },
    },
    deletionChangeOfMind: (days: number) =>
      `Mudou de ideia? Entre de novo em até ${days} dias e o pedido é cancelado.`,
    deletionGrace: (days: number) => `Você tem ${days} dias para desistir do pedido.`,
    yourPassword: 'Sua senha',
    googleOnlyHint: 'Se você entra só com o Google, deixe em branco.',
    /** Uma linha por meio de entrada, no Perfil da web. */
    signInMethods: {
      title: 'Como você entra',
      google: 'Google',
      password: 'E-mail e senha',
      inUse: 'Você entra assim.',
      connected: 'Conectado',
      googleAvailable: 'Entre também com ele.',
      noPassword: 'Ainda sem senha.',
      createPassword: 'Criar senha',
      changePassword: 'Trocar senha',
      /** No app, a recuperação vai direto para o e-mail da conta. */
      changePasswordIntro: (email: string) =>
        `Vamos enviar para ${email} um link para você escolher a nova senha.`,
      createPasswordIntro: (email: string) =>
        `Para entrar também com ${email}. O Google continua valendo.`,
      connectGoogle: 'Conectar',
      connectGoogleTitle: 'Conectar o Google',
      connectGoogleIntro:
        'Conecte uma conta Google para entrar também com ela. Seu e-mail, seus ministérios e o resto continuam os mesmos.',
      googleConnected: 'Conta Google conectada. Agora você também entra com ela.',
      notNow: 'Agora não',
    },
    googleTitle: 'Entrar com Google',
    googleExplanation:
      'Vincule uma conta Google para entrar também com ela. Seu e-mail, seus ministérios e o resto continuam os mesmos.',
    googlePasswordFirst:
      'Digite sua senha e escolha a conta Google. A senha confirma que a conta é sua.',
    googlePasswordRequired: 'Digite sua senha para vincular o Google.',
    googleLinkedNote: 'Conta Google vinculada. Você pode entrar com ela ou com e-mail e senha.',
    googleOnlyNote: 'Você entra só com o Google.',
    /** A primeira senha da conta criada pelo Google (ADR-038). */
    passwordCreationExplanation: (email: string) =>
      `Crie uma senha para entrar também com o e-mail ${email}. Seus ministérios e o resto continuam os mesmos.`,
    passwordCreationConfirm:
      'Depois, escolha a conta Google com que você entra. Ela confirma que a conta é sua.',
    passwordCreated: (email: string) =>
      `Senha criada. Agora você também entra com ${email} e essa senha.`,
    passwordAlreadySet:
      'Sua conta já tem senha. Para trocá-la, use “Esqueci a senha” na tela de entrada.',
    otherGoogleAccount:
      'Essa não é a conta Google com que você entra. Escolha a conta Google vinculada à sua conta.',
    googleChecking: 'Conferindo como você entra',
    googleUnknown:
      'Não foi possível conferir como você entra. Verifique a conexão e tente de novo.',
    googleLinkedDone: 'Conta Google vinculada.',
    confirmDeletion: 'Confirmar exclusão',
    deletionSimulated: 'Na demonstração, a exclusão é simulada: nada é apagado.',
    deletionRequested: 'Pedido de exclusão registrado',
    cancelWithin: (days: number) => `Para cancelar, entre de novo em até ${days} dias.`,
    wrongPassword: 'Senha incorreta.',
    lastAdministrator:
      'Você é a única pessoa que administra um ministério com outros membros, contando quem pediu exclusão e ainda pode voltar. Passe a administração a alguém antes de excluir a conta.',
    lastPlatformAdministrator:
      'Você é a única pessoa que administra a plataforma. Torne outra pessoa administradora antes de excluir a conta.',
    tooManyAttempts: 'Muitas tentativas. Aguarde alguns minutos.',
    deletionFailed: 'Não foi possível pedir a exclusão. Verifique a conexão e tente de novo.',
    signOutFailed: 'Não foi possível sair. Verifique a conexão e tente de novo.',
  },
  ministries: {
    one: 'Ministério',
    mine: 'Meus ministérios',
    personalSpace: 'Meu espaço',
    personalExplanation: 'Só você vê os eventos e repertórios deste espaço.',
    personalHint: 'Só você vê o que está aqui',
    inUse: 'Em uso',
    /** No app, a aba Ministério mostra o ministério em uso. */
    useAndOpen: 'Passa a usar este ministério no app.',
    createOrJoinMinistry: 'Criar ou entrar em um ministério',
    createOrJoin: 'Criar ou entrar em outro',
    roleAndMembers: (role: string, count: number) =>
      `${role} · ${count === 1 ? '1 membro' : `${count} membros`}`,
    loading: 'Carregando o ministério',
    onlyCoordination: 'Somente a coordenação gerencia membros, permissões e convites.',
    members: 'Membros',
    roleOf: (member: string) => `Papel de ${member}`,
    roleUpdated: 'Papel atualizado.',
    capabilitiesUpdated: 'Permissões atualizadas.',
    memberRemoved: 'Membro removido.',
    remove: 'Remover',
    removeNamed: (member: string) => `Remover ${member}`,
    removeMember: 'Remover membro',
    losesAccess: (member: string) =>
      `${member} perde o acesso aos eventos e repertórios deste ministério.`,
    /** Ao remover alguém com algum link de convite ainda valendo. */
    linksStillWork:
      'Os links de convite continuam valendo: quem os guardou pode entrar com outra conta. Para impedir, revogue-os em Convites e crie outros.',
    leave: 'Sair do ministério',
    leaveQuestion:
      'Você perde o acesso aos eventos e repertórios deste ministério e sai das escalas dele. Para voltar, vai precisar de um convite novo.',
    confirmLeave: 'Sair',
    leaveLastAdmin:
      'Você é a única pessoa que administra este ministério. Antes de sair, dê a outra pessoa um papel que gerencie membros.',
    rolesTitle: 'Papéis e permissões',
    roleCapability: (role: string, capability: string) => `${role}: ${capability}`,
    invitations: {
      title: 'Convites',
      copyLink: 'Copiar link do convite',
      shareLink: 'Compartilhar link do convite',
      /** Vai junto do link, para quem o recebe entender o convite sem conhecer o app. */
      linkMessage: (ministry: string) =>
        `Convido você para entrar no ministério “${ministry}”.\n\nNossos eventos e repertórios ficam no Cecília, app de repertórios e cifras. Abra o link, entre ou crie uma conta e confirme.`,
      linkLabel: 'Link do convite',
      role: 'Papel do convite',
      create: 'Gerar convite',
      creating: 'Gerando convite…',
      revoked: 'Convite revogado.',
      created: 'Convite criado. Compartilhe o código agora: ele não será mostrado de novo.',
      /** A mesma frase com o código no meio, como a web a mostra. */
      createdBeforeCode: 'Convite criado. Compartilhe o código',
      createdAfterCode: 'agora: ele não será mostrado de novo.',
      to: (role: string) => `Convite para ${role}`,
      /** Vale para o link que está sendo criado, antes e depois de gerá-lo. */
      linkNote:
        'O mesmo link serve para várias pessoas e não vence. Quem o abrir e confirmar entra com este papel, até você revogá-lo.',
      createdOn: (date: string) => `criado ${date}`,
      neverExpires: 'não vence',
      expires: (date: string) => `vence ${date}`,
      revoke: 'Revogar',
      revokeNamed: (role: string, date: string) => `Revogar convite para ${role}, criado ${date}`,
      status: {
        valid: 'Válido',
        expired: 'Expirado',
        revoked: 'Revogado',
        used: 'Utilizado',
      } satisfies Record<InvitationStatus, string>,
    },
    lastAdmin: 'É preciso manter ao menos um administrador no ministério.',
  },
  /** Onde ouvir a música (BR19). */
  media: {
    openSongIn: (song: string, service: string) => `Abrir ${song} no ${service}`,
    needsNetwork: 'A mídia precisa de internet.',
    openIn: (service: string) => `Abrir no ${service}`,
    listen: 'Ouvir',
    listenTo: (song: string) => `Ouvir ${song}`,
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
      'ambiguous-major':
        'acorde com “M” maiúsculo é lido como maior; se for menor, escreva com “m” minúsculo',
      'malformed-directive': 'diretiva sem fechamento de chave',
      'unknown-directive': 'diretiva desconhecida, ignorada',
      'invalid-key': 'tom inválido em {key}',
      'unexpected-section-end': 'fim de seção sem início correspondente',
      'unclosed-section': 'seção aberta sem fechamento',
    },
  },
  /** As notas extremas da melodia e o tom que cabe na voz de quem canta (BR54). */
  melody: {
    title: 'Melodia (opcional)',
    hint: 'A nota mais grave e a mais aguda que se canta, no tom original. Ajudam cada um a achar o tom para a própria voz.',
    lowest: 'Nota mais grave da melodia',
    highest: 'Nota mais aguda da melodia',
    unknown: 'Não sei',
    range: (lowest: string, highest: string) => `Melodia de ${lowest} a ${highest}`,
    errors: {
      incomplete: 'Informe as duas notas da melodia ou nenhuma.',
      inverted: 'A nota mais aguda da melodia precisa ficar acima da mais grave.',
      'too-wide': 'As notas da melodia passam de três oitavas. Confira as duas.',
      'out-of-range': 'Escolha notas de Dó 2 a Mi 6.',
    },
    myKey: {
      open: 'Tom para a minha voz',
      needSpan: 'Primeiro, diga até onde a sua voz vai com conforto. Leva um minuto.',
      findSpan: 'Descobrir minha extensão',
      yourVoice: (span: string) => `Sua voz: ${span}`,
      needMelody: (key: string) =>
        `Ninguém informou as notas desta melodia. Se você sabe, informe no tom ${key}. Vale só para você, nesta leitura.`,
      use: 'Ver os tons',
      today: (key: string) => `Hoje, em ${key}`,
      fits: (lowest: string, highest: string) =>
        `Você canta de ${lowest} a ${highest}. Cabe na sua voz.`,
      passes: (lowest: string, highest: string, semitones: number) =>
        `Você cantaria de ${lowest} a ${highest}. Passa ${semitones === 1 ? 'meio tom' : `${semitones} semitons`} do seu conforto.`,
      suggestions: 'Tons que cabem na sua voz',
      closest: 'Nenhum tom cabe inteiro. Estes passam menos',
      from: (lowest: string, highest: string) => `De ${lowest} a ${highest}`,
      guitar: (capo: number, shape: string) =>
        capo === 0
          ? 'Violão: formas abertas'
          : `Violão: capotraste na ${capo}ª casa, formas de ${shape}`,
      current: 'Tom de hoje',
      useKey: (key: string) => `Usar ${key}`,
      onlyYou: 'Muda só a sua leitura. O tom do evento quem muda é a coordenação.',
      close: 'Fechar',
    },
  },
  submission: {
    missingTitle: 'Informe o título.',
    missingArtist: 'Informe o artista ou autor.',
    artistsTooLong: 'Os nomes dos artistas juntos passam de 200 letras.',
    missingSheet: 'Escreva a cifra.',
    brokenSheet: 'Corrija os erros da cifra antes de enviar.',
    missingAuthorization: 'Confirme a autorização para enviar.',
  },
  sheetImport: {
    button: 'Importar arquivo',
    hint: 'PDF com texto, ChordPro (.cho, .chordpro) ou .txt, com os acordes entre colchetes ou na linha de cima da letra.',
    reading: 'Lendo o arquivo…',
    undo: 'Desfazer importação',
    pickerFailed: 'Não foi possível abrir os arquivos do aparelho.',
    tooLarge: 'O arquivo passa de 5 MB. Escolha um PDF menor.',
    textTooLarge: 'O arquivo passa de 1 MB. Escolha um arquivo com uma música só.',
    unsupported: (name: string) =>
      `"${name}" não é de um tipo aceito. Escolha um PDF, um ChordPro ou um .txt.`,
    notText: (name: string) => `"${name}" não é um arquivo de texto.`,
    emptyText: (name: string) => `"${name}" não tem letra nem acordes.`,
    /** Avisos que acompanham a cifra importada. */
    firstOfMany: (count: number) => `O arquivo tem ${count} músicas; entrou só a primeira.`,
    capo: (fret: number) =>
      `Ela pede capotraste na casa ${fret}: os acordes ficaram como no arquivo. Confira o tom original.`,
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
  /** Importação de músicas em lote, só para quem modera ou administra (BR89). */
  songImport: {
    title: 'Importar músicas',
    description:
      'Junte as cifras num lote, confira cada uma na prévia e publique todas de uma vez. Nada é enviado antes do botão final.',
    restrictedTitle: 'Área restrita',
    restrictedMessage: 'Só quem modera o catálogo ou administra a plataforma importa músicas.',
    sources: 'Adicionar ao lote',
    links: 'Links de vídeos do YouTube',
    linksHint: (limit: number) =>
      `Um por linha, até ${limit}. A cifra vem da descrição do vídeo, e o link já entra na música.`,
    readLinks: 'Ler vídeos',
    readingLinks: (done: number, total: number) => `Lendo vídeo ${done + 1} de ${total}…`,
    tooManyLinks: (limit: number) => `São no máximo ${limit} links por vez.`,
    paste: 'Colar cifra',
    pasteHint:
      'Copie a cifra no site, com os acordes na linha de cima da letra, e cole aqui. Também aceita ChordPro. Uma música por vez.',
    pasteOrigin: 'De onde veio o texto',
    pasteOrigins: {
      sheet: 'Site de cifras ou editor de texto',
      video: 'Descrição de um vídeo do YouTube',
    },
    addPaste: 'Adicionar cifra colada',
    emptyPaste: 'Cole uma cifra com letra e acordes.',
    file: 'Arquivo',
    /** Por que um link não virou música. */
    linkFailures: {
      invalid: 'não é o link de um vídeo do YouTube.',
      noSheet: 'a descrição não tem letra com acordes.',
      notFound: 'o vídeo é privado ou não existe.',
      unavailable:
        'a leitura do YouTube não está configurada neste servidor. Cole a descrição em "Colar cifra".',
      busy: 'o YouTube não respondeu ou a cota do dia acabou. Tente mais tarde.',
      repeated: 'já está neste lote.',
    },
    linkFailure: (link: string, reason: string) => `${link}: ${reason}`,
    failedLinks: 'Links que não entraram no lote',
    batch: 'Músicas do lote',
    empty: 'O lote está vazio. Adicione a primeira música acima.',
    untitled: 'Música sem título',
    remove: 'Remover do lote',
    removeNamed: (title: string) => `Remover do lote: ${title}`,
    edit: 'Conferir e editar os campos',
    sheetPreview: (title: string) => `Prévia: ${title}`,
    notes: 'Confira nesta música',
    keyDeduced: (key: string) => `O tom ${key} foi deduzido dos acordes: a fonte não o informa.`,
    keyUncertain: (key: string) =>
      `O tom ${key} é um palpite: outro serve quase tão bem. Confira antes de publicar.`,
    outsideChords: (chords: string) =>
      `Acordes fora da escala do tom: ${chords}. Podem ser de passagem ou erro da fonte.`,
    capo: (fret: number) =>
      `A fonte pede capotraste na casa ${fret}: os acordes ficaram como estão lá. Confira o tom.`,
    noChords: 'Nenhum acorde reconhecido: o texto entrou como letra. Escolha o tom.',
    channelOnly: 'A descrição não diz o compositor: só o canal entrou como artista.',
    onlyFirst: (count: number) => `O texto tem ${count} músicas; entrou só a primeira.`,
    noGenre: 'Sem gênero, ela não aparece no filtro "Gênero" da Biblioteca.',
    useGenres: (genres: string) => `Usar o gênero das outras músicas do artista: ${genres}`,
    sameTitle:
      'A Biblioteca já tem música com este título. Se for a mesma, marque esta como versão dela em "Esta música é".',
    sameTitleList: 'Músicas com o mesmo título',
    statuses: {
      ready: 'A conferir',
      sending: 'Enviando',
      queued: 'Na fila da moderação',
      published: 'Publicada',
      failed: 'Não concluída',
    },
    seeSong: 'Abrir a música',
    fixFields: 'Corrija os campos marcados nesta música.',
    duplicatePublished:
      'Já existe na Biblioteca com o mesmo título, artista e tipo de versão. Não foi enviada.',
    duplicateQueued: 'Já está na fila da moderação com o mesmo título e artista. Não foi enviada.',
    finish: 'Concluir a importação',
    declaration:
      'Declaro que tenho autorização para compartilhar as letras e cifras de todas as músicas deste lote.',
    publishNow: 'Publicar já',
    publishNowHint:
      'Aprova só o que este lote enviar, depois da sua conferência. Desmarcado, tudo fica na fila da moderação.',
    submitPublish: (count: number) =>
      count === 1 ? 'Publicar 1 música' : `Publicar ${count} músicas`,
    submitQueue: (count: number) =>
      count === 1 ? 'Enviar 1 música para a fila' : `Enviar ${count} músicas para a fila`,
    progress: (done: number, total: number) => `Enviando ${done + 1} de ${total}…`,
    summary: (published: number, queued: number, failed: number) =>
      [`Publicadas: ${published}`, `na fila: ${queued}`, `não concluídas: ${failed}`].join(' · '),
    clearDone: 'Tirar do lote as concluídas',
  },
  downloads: {
    understood: 'Entendi',
    noticesRegion: 'Avisos sobre cópias offline',
    demoCopiesInTab:
      'As cópias ficam na memória desta aba e somem ao recarregar. O offline real vem depois.',
    keptInBrowser:
      'As cópias ficam neste aparelho e valem por até 7 dias. Renove com conexão antes da missa.',
    demoCopiesInApp: 'As cópias ficam na memória e somem ao fechar o app.',
    keptInApp:
      'As cópias ficam neste aparelho e podem ser abertas sem conexão enquanto estiverem válidas.',
    removeAll: 'Remover todos os downloads',
    mayBeErased:
      'O navegador pode apagar estas cópias se faltar espaço no aparelho. Confira antes da missa se o repertório ainda abre sem conexão.',
    nothingTitle: 'Nada para baixar ainda',
    nothingMessage: 'Quando um repertório for publicado, ele aparece aqui.',
    publishedList: 'Repertórios publicados',
    deviceCopies: 'Cópias neste aparelho',
    deviceCopiesDescription: 'Repertórios baixados que abrem sem conexão, enquanto a cópia valer.',
    noCopiesTitle: 'Nenhuma cópia neste aparelho',
    noCopiesMessage: 'Baixe um repertório com conexão para tocá-lo offline.',
    copiesList: 'Cópias do aparelho',
    expiredOn: (when: string) => `Cópia vencida em ${when}.`,
    connectToRenewCopy: 'Conecte-se para renovar o download.',
    openMusicianOf: (event: string) => `Abrir modo músico: ${event}`,
    reconnect: 'Tentar reconectar',
    openingCopies: 'Abrindo as cópias',
    simulated: 'Download simulado',
    notYet: 'Ainda não baixado.',
    /** Na tela do evento, numa linha só com a ação de baixar. */
    notYetHere: 'Repertório ainda não baixado neste aparelho.',
    downloadForOffline: 'Baixar para tocar sem internet',
    downloadForOfflineSimulated: 'Baixar para tocar sem internet (simulado)',
    downloaded: (revision: number, time: string) => `Baixado · revisão ${revision} · ${time}`,
    expiredAt: (when: string) => `Cópia vencida em ${when}`,
    newRevision: 'Nova revisão disponível',
    validUntil: (when: string) => `Vale até ${when}.`,
    connectToRenew: 'Conecte-se para renovar o download antes de tocar offline.',
    previousStays: (revision: number) =>
      `A cópia anterior (revisão ${revision}) continua disponível.`,
    progress: 'Baixando repertório',
    download: 'Baixar repertório',
    downloadSimulated: 'Baixar repertório (simulado)',
    update: 'Atualizar download',
    renew: 'Renovar download',
    extend: 'Renovar validade',
    retry: 'Tentar baixar de novo',
    remove: 'Remover download',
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
    playlistDeletedNotice: (name: string) =>
      `A playlist "${name}" foi excluída. A cópia foi apagada deste aparelho.`,
  },
  /** A escala de músicos de cada data do evento (BR59, BR60). */
  roster: {
    title: 'Escala',
    loading: 'Carregando a escala',
    empty:
      'Ninguém na escala ainda. Escale quem vai tocar e cantar, e cada pessoa responde se vai.',
    functions: {
      voice: 'Voz',
      'backing-vocals': 'Vocal de apoio',
      psalmist: 'Salmista',
      guitar: 'Violão',
      'electric-guitar': 'Guitarra',
      bass: 'Baixo',
      keyboard: 'Teclado',
      drums: 'Bateria',
      percussion: 'Percussão',
      violin: 'Violino',
      flute: 'Flauta',
      sound: 'Som',
      projection: 'Projeção',
    } satisfies Record<RosterFunction, string>,
    answers: {
      pending: 'Sem resposta',
      going: 'Vai',
      not_going: 'Não vai',
    } satisfies Record<RosterAnswer, string>,
    /** Quantas pessoas deram cada resposta; as que ninguém deu ficam de fora. */
    summary: {
      going: (count: number) => (count === 1 ? '1 vai' : `${count} vão`),
      not_going: (count: number) => (count === 1 ? '1 não vai' : `${count} não vão`),
      pending: (count: number) => `${count} sem resposta`,
    } satisfies Record<RosterAnswer, (count: number) => string>,
    reasonIs: (reason: string) => `Motivo: ${reason}`,
    add: 'Escalar alguém',
    addDescription: 'A pessoa recebe um aviso e responde se vai.',
    person: 'Pessoa',
    choosePerson: 'Escolha a pessoa',
    missingPerson: 'Escolha a pessoa.',
    everyoneAdded: 'Todos do ministério já estão na escala.',
    functionsLabel: 'Funções',
    otherFunctions: 'Outras funções',
    otherFunctionsHint: 'Separe com vírgula. Ex.: Sanfona, Violoncelo.',
    save: 'Salvar',
    change: 'Mudar funções',
    changeOf: (name: string) => `Funções de ${name}`,
    remove: 'Tirar da escala',
    actionsOf: (name: string) => `Ações de ${name} na escala`,
    you: 'Você está na escala',
    yourAnswer: 'Você vai?',
    go: 'Vou',
    cannotGo: 'Não posso',
    reason: 'Motivo (opcional)',
    reasonHint: 'Só quem gerencia os eventos do ministério lê.',
    confirmCannotGo: 'Avisar que não posso',
    changeUntilStart: 'Você pode mudar a resposta até o evento começar.',
    /** No Início: o que espera a resposta da pessoa, em todos os ministérios. */
    waiting: 'Responda à escala',
    refusedTitle: 'Confira a escala',
    /** Recusas do servidor, pelo código da resposta. */
    refusals: {
      'roster-function-required': 'Escolha ao menos uma função.',
      'too-many-roster-functions': 'Uma pessoa tem no máximo 8 funções no mesmo evento.',
      'roster-function-too-long': 'O nome de uma função tem no máximo 40 letras.',
      'not-a-member': 'Esta pessoa não participa mais do ministério.',
      'not-on-roster': 'Você não está mais na escala deste evento.',
      'event-started': 'O evento já começou, e a resposta não muda mais.',
      'event-over': 'O evento já terminou, e a escala não muda mais.',
      'event-cancelled': 'O evento foi cancelado, e a escala não muda mais.',
    } as Readonly<Record<string, string>>,
  },
  events: {
    /** Criar outro evento a partir deste (BR61). */
    duplicate: {
      action: 'Duplicar evento',
      copyOf: (title: string) => `Cópia de: ${title}`,
      hint: 'Escolha a nova data e ajuste o que precisar. O repertório também será copiado: depois de criar, revise, salve e publique. O evento original não muda.',
      typeNotice: (type: string) =>
        `O repertório é de ${type}: se você trocar o tipo, ele não será copiado.`,
    },
    /** O ensaio com momentos e o evento que ele prepara (BR77), pelo tipo desse evento. */
    conversion: {
      convert: {
        mass: 'Transformar em missa',
        retreat: 'Transformar em retiro',
        wedding: 'Transformar em casamento',
      },
      converting: 'Transformando…',
      create: {
        mass: 'Criar missa a partir deste ensaio',
        retreat: 'Criar retiro a partir deste ensaio',
        wedding: 'Criar casamento a partir deste ensaio',
      },
      warning: {
        mass: 'O ensaio vira a missa e sai da agenda. Não dá para desfazer.',
        retreat: 'O ensaio vira o retiro e sai da agenda. Não dá para desfazer.',
        wedding: 'O ensaio vira o casamento e sai da agenda. Não dá para desfazer.',
      },
      keeps:
        'O repertório, a publicação, a escala e os links continuam. Quem tem o convite ou o link passa a ver o evento novo.',
      guests: (count: number) =>
        count === 1
          ? '1 pessoa convidada para o ensaio verá o evento novo.'
          : `${count} pessoas convidadas para o ensaio verão o evento novo.`,
      keepRehearsal: 'Para manter o ensaio na agenda, crie outro evento a partir dele.',
      fromRehearsal: (title: string) => `A partir do ensaio: ${title}`,
      createHint:
        'Escolha a data e ajuste o que precisar. O repertório vem junto, nos mesmos momentos: depois de criar, revise, salve e publique. O ensaio não muda.',
      gloriaStays:
        'A missa deste dia não tem Glória, e o repertório tem música nele. A música continua até você a tirar.',
      withoutMomentsTitle: 'Este ensaio não tem momentos',
      withoutMomentsMessage:
        'Divida o repertório em momentos com um template de missa, retiro ou casamento e salve o rascunho.',
      refusedTitle: 'Este ensaio não pode ser transformado',
      /** O motivo, calculado na tela ou pelo código da resposta do servidor. */
      refusals: {
        'not-a-rehearsal': 'Só um ensaio pode ser transformado.',
        'rehearsal-repeats':
          'Ele faz parte de uma repetição, e as outras datas continuam sendo ensaio.',
        'rehearsal-has-dates': 'Ele tem mais de uma data, e todas mudariam de tipo.',
        'rehearsal-started': 'Ele já começou ou já passou, e o histórico não muda.',
        'rehearsal-without-moments': 'O repertório salvo não tem momentos.',
        'published-moments-differ':
          'O repertório publicado tem momentos de outro tipo. Publique de novo e tente outra vez.',
      } as Readonly<Record<string, string>>,
    },
    transfer: 'Transferir evento',
    transferDestination: 'Destino do evento',
    transferDescription:
      'O evento e o repertório serão movidos. O evento sairá do espaço atual e ficará disponível no destino. A escala de músicos não vai junto: será apagada.',
    transferring: 'Transferindo…',
    transferred: 'Evento transferido.',

    one: 'Evento',
    new: 'Novo evento',
    edit: 'Editar evento',
    loading: 'Carregando evento',
    typeFilter: 'Tipo',
    allTypes: 'Todos',
    noneTitle: 'Nenhum evento agendado',
    noneMessage: 'Crie o próximo evento para montar o repertório.',
    /** Filtro de tipo sem resultado; o tipo vem do catálogo (`eventTypes`). */
    noneOfType: (type: string) => `Nenhum evento do tipo ${type}`,
    noneUpcomingOfType: (type: string) => `Nenhum evento agendado do tipo ${type}`,
    noneOfTypeMessage: 'Limpe o filtro para ver os outros eventos.',
    clearFilter: 'Limpar filtro',
    upcoming: 'Próximos',
    upcomingList: 'Próximos eventos',
    past: 'Anteriores',
    pastList: 'Eventos anteriores',
    inProgress: 'Em andamento',
    openMusician: 'Abrir modo músico',
    moreActions: 'Mais ações do evento',
    details: 'Detalhes do evento',
    /** Aviso do evento em andamento, para quem pode finalizá-lo. */
    happeningSince: (time: string) =>
      `Acontecendo desde ${time}. Quando acabar, finalize para ele ir para os anteriores.`,
    cancel: 'Cancelar evento',
    confirmCancel: 'Confirmar cancelamento',
    finish: 'Finalizar evento',
    confirmFinish: 'Confirmar finalização',
    finishNote:
      'Missas e ensaios não têm hora para acabar. Ao finalizar, o evento passa para os anteriores. Se ninguém finalizar, ele passa sozinho na virada do dia.',
    staysCancelled: 'O evento continua na lista como cancelado.',
    cannotUndo: 'Esta ação não pode ser desfeita.',
    cannotUndoInDemo: 'Esta ação não pode ser desfeita na demonstração.',
    cancelledTitle: 'Evento cancelado',
    cancelledMessage: 'Eventos cancelados não podem ser editados.',
    back: 'Voltar ao evento',
    saveChanges: 'Salvar alterações',
    discardChanges: 'Descartar alterações',
    create: 'Criar evento',
    creating: 'Criando…',
    type: 'Tipo de evento',
    typeIs: (type: string) => `Tipo: ${type}.`,
    typeFixed: 'O tipo não muda depois de criado.',
    title: 'Título',
    titleExample: 'Ex.: Missa das 10h',
    date: 'Data',
    startDate: 'Data de início',
    time: 'Horário',
    startTime: 'Horário de início',
    endDate: 'Data de término',
    endTime: 'Horário de término',
    timezone: 'Fuso horário',
    location: 'Local',
    usedLocations: 'Locais já usados',
    useLocation: (name: string) => `Usar o local ${name}`,
    reload: 'Recarregar dados',
    reloadWarning: 'O que você digitou será substituído pela versão atual.',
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
    /** O mesmo evento em várias datas, com um só repertório (BR39). */
    dates: {
      title: 'Datas deste evento',
      add: 'Adicionar outra data',
      addHint:
        'Para o evento que se repete com o mesmo repertório, como a missa de sábado à noite e a de domingo de manhã.',
      /** As datas do formulário além da primeira. */
      ordinal: (position: number) => `${position}ª data`,
      remove: (position: number) => `Remover a ${position}ª data`,
      addDescription: 'O evento se repete na nova data com o mesmo título, local e repertório.',
      confirmAdd: 'Adicionar data',
      adding: 'Adicionando…',
      added: 'Data adicionada.',
      sharedSetlist: 'O repertório é o mesmo em todas as datas deste evento.',
      sharedSetlistEditing: 'O que você mudar aqui muda em todas.',
      /** Ao abrir outra data com o repertório editado e não salvo. */
      unsavedTitle: 'Trocar de data sem salvar?',
      unsavedMessage:
        'O que você mudou no repertório ainda não foi salvo e pode se perder. Salve o rascunho para a mudança valer em todas as datas.',
      leaveUnsaved: 'Trocar sem salvar',
      /** Na edição, só quando a data preenchida desfaz as respostas de alguém (BR59). */
      asksRosterAgain:
        'Quem está na escala vai precisar responder de novo, porque a data ou o horário mudou. O aviso sai quando você salvar.',
      titleForAll:
        'Este evento tem outras datas. O título vale para todas; data, horário, fuso e local, só para esta.',
      /** No lugar de `staysCancelled`, que fala do evento inteiro. */
      cancelsOnlyThis:
        'Só esta data será cancelada, e ela continua na lista como cancelada. As outras não mudam.',
      transfersAll: 'As outras datas deste evento vão junto.',
      /** Depois da data em destaque: "Sábado, 19 de dezembro e mais 1 data". */
      more: (count: number) => (count === 1 ? 'e mais 1 data' : `e mais ${count} datas`),
      refusedTitle: 'Confira as datas',
      /** Recusas do servidor, pelo código da resposta. */
      refusals: {
        'duplicate-event-date': 'O evento já tem uma data neste dia e horário.',
        'too-many-event-dates': 'Um evento tem no máximo 50 datas.',
      } as Readonly<Record<string, string>>,
    },
    /** O evento que se repete: cada data é um evento próprio, com repertório próprio (BR42, BR43). */
    recurrence: {
      repeat: 'Repetir',
      none: 'Não se repete',
      custom: 'Personalizar…',
      chooseDate: 'Escolha a data para ver as opções de repetição.',
      ownSetlists:
        'Cada data vira um evento, com repertório próprio. As dos próximos 90 dias já aparecem na agenda.',
      every: 'Repetir a cada',
      frequency: 'Frequência',
      units: {
        daily: (count: number) => (count === 1 ? 'dia' : 'dias'),
        weekly: (count: number) => (count === 1 ? 'semana' : 'semanas'),
        monthly: (count: number) => (count === 1 ? 'mês' : 'meses'),
        yearly: (count: number) => (count === 1 ? 'ano' : 'anos'),
      },
      onWeekdays: 'Nos dias',
      monthlyBy: 'No mês',
      ends: 'Termina',
      never: 'Nunca',
      onDate: 'Em uma data',
      untilDate: 'Último dia',
      afterCount: 'Depois de algumas vezes',
      count: 'Quantas vezes',
      /** Do domingo (0) ao sábado (6), como a regra guarda. */
      weekdayNames: ptBRWeekdays,
      weekdayShort: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
      /** "no domingo", "na sexta-feira": o sábado e o domingo são masculinos. */
      onWeekday: (weekday: number) =>
        `${weekday === 0 || weekday === 6 ? 'no' : 'na'} ${ptBRWeekdays[weekday] ?? ''}`,
      /** "no primeiro domingo", "na última sexta-feira"; -1 é a última semana do mês. */
      onPosition: (week: number, weekday: number) => {
        const masculine = weekday === 0 || weekday === 6;
        const ordinals = masculine
          ? ['primeiro', 'segundo', 'terceiro', 'quarto']
          : ['primeira', 'segunda', 'terceira', 'quarta'];
        const position = week === -1 ? (masculine ? 'último' : 'última') : ordinals[week - 1];
        return `${masculine ? 'no' : 'na'} ${position ?? ''} ${ptBRWeekdays[weekday] ?? ''}`;
      },
      /** "no domingo e na sexta-feira". */
      list: (items: readonly string[]) =>
        items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`,
      daily: (interval: number) => (interval === 1 ? 'Todos os dias' : `A cada ${interval} dias`),
      weekly: (interval: number, days: string) =>
        interval === 1 ? `Toda semana ${days}` : `A cada ${interval} semanas ${days}`,
      monthlyDay: (interval: number, day: number) =>
        interval === 1 ? `Todo mês no dia ${day}` : `A cada ${interval} meses no dia ${day}`,
      monthlyPosition: (interval: number, position: string) =>
        interval === 1 ? `Todo mês ${position}` : `A cada ${interval} meses ${position}`,
      yearly: (interval: number, date: string) =>
        interval === 1 ? `Todo ano em ${date}` : `A cada ${interval} anos em ${date}`,
      monthlyOnDay: (day: number) => `No dia ${day}`,
      /** "Toda semana na sexta-feira, às 17:00". */
      at: (pattern: string, time: string) => `${pattern}, às ${time}`,
      until: (summary: string, date: string) => `${summary}, até ${date}`,
      times: (summary: string, count: number) =>
        `${summary}, ${count === 1 ? '1 vez' : `${count} vezes`}`,
      invalidInterval: 'Informe de 1 a 99.',
      missingWeekdays: 'Escolha ao menos um dia.',
      missingUntil: 'Informe o último dia.',
      untilBeforeStart: 'O último dia não pode ser antes do início.',
      invalidCount: 'Informe de 1 a 500 vezes.',
      editOnlyThis:
        'O que você mudar aqui vale só para esta data, que deixa de seguir as mudanças da repetição.',
      change: 'Mudar a repetição',
      changeTitle: 'Mudar esta e as seguintes',
      asksRosterAgain:
        'Com o novo horário, quem está na escala dessas datas vai precisar responder de novo. O aviso sai quando você salvar.',
      changeFrom: (date: string) =>
        `Vale a partir de ${date}. As datas anteriores não mudam, e as que você editou à parte mantêm o título, o horário e o local.`,
      saveChange: 'Salvar a repetição',
      savingChange: 'Salvando…',
      end: 'Encerrar a repetição',
      endTitle: 'Encerrar a repetição?',
      endFrom: (date: string) =>
        `As datas a partir de ${date} saem da agenda. As que já têm repertório ou foram editadas à parte ficam como eventos avulsos.`,
      confirmEnd: 'Encerrar a repetição',
      ending: 'Encerrando…',
      ended: 'A repetição foi encerrada.',
      changed: 'A repetição foi mudada.',
      /** Quantas ocorrências ficaram como eventos avulsos (BR43). */
      released: (count: number) =>
        count === 1
          ? '1 data que já tinha repertório ou foi editada à parte ficou como evento avulso.'
          : `${count} datas que já tinham repertório ou foram editadas à parte ficaram como eventos avulsos.`,
      endedNotice: 'Esta data veio de uma repetição que já foi encerrada.',
      /** No calendário, a data além dos 90 dias, que ainda não é um evento. */
      projected: 'Prevista',
      projectedHint: 'Data prevista da repetição. Ela vira um evento 90 dias antes.',
      refusedTitle: 'Confira a repetição',
      /** Recusas do servidor, pelo código da resposta. */
      refusals: {
        'invalid-recurrence': 'A repetição tem um valor inválido.',
        'recurrence-without-occurrences': 'Esta repetição não tem nenhuma data por vir.',
        'event-type-not-recurring': 'O retiro, a novena e o casamento não se repetem.',
        'too-many-recurrences':
          'O ministério já tem 30 repetições ativas. Encerre uma para criar outra.',
        'recurring-event':
          'Esta data faz parte de uma repetição: ela não ganha outras datas nem muda de ministério.',
        'recurrence-ended': 'Esta repetição já foi encerrada ou mudada. Recarregue a tela.',
        'stale-recurrence': 'Outra pessoa mudou esta repetição. Recarregue a tela.',
        'recurrence-change-in-past': 'Só dá para mudar a repetição de hoje em diante.',
      } as Readonly<Record<string, string>>,
    },
  },
  moderation: {
    indicatedMoments: (moments: string) => `Momentos indicados: ${moments}`,
    indicatedSeasons: (seasons: string) => `Tempos litúrgicos indicados: ${seasons}`,
    indicatedThemes: (themes: string) => `Categorias indicadas: ${themes}`,
    indicatedGenres: (genres: string) => `Gêneros indicados: ${genres}`,
    noMoment: 'nenhum',
    noGenre: 'nenhum',
    noTheme: 'nenhuma',
    anySeason: 'qualquer tempo',
    simulated: 'Moderação simulada',
    loadingQueue: 'Carregando a fila',
    waiting: 'Aguardando análise',
    nothingWaiting: 'Nada aguardando análise.',
    submissionKinds: { 'new-song': 'Cifra nova', 'new-version': 'Correção' },
    submittedBy: (kind: string, author: string) => `${kind} · enviada por ${author}`,
    openReports: 'Denúncias abertas',
    noReports: 'Nenhuma denúncia aberta.',
    reportedBy: (name: string) => `Denunciada por ${name}`,
    reasonBy: (reason: string, name: string) => `${reason} · por ${name}`,
    history: 'Histórico',
    noHistory: 'Nenhuma decisão registrada.',
    restrictedTitle: 'Área restrita a moderadores',
    restrictedMessage: 'A moderação do catálogo é separada dos papéis nos ministérios.',
    review: 'Análise',
    loadingCase: 'Carregando o caso',
    sentBy: (author: string) => `Enviada por ${author}`,
    backToQueue: 'Voltar à fila',
    publishedVersion: 'Cifra publicada',
    underReview: 'Em análise',
    proposedLinks: 'Links propostos',
    proposedLinksHint: 'Vieram com esta correção e só valem na música se você aprovar.',
    proposedArtists: 'Artistas propostos',
    proposedTags: 'Marcações propostas',
    proposedTagsHint: 'Vieram com esta correção e só valem na música se você aprovar.',
    versionAndKey: (revision: number, key: string) => `Revisão ${revision} · tom ${key}`,
    reports: 'Denúncias',
    by: (name: string) => `Por ${name}`,
    decision: 'Decisão',
    approve: 'Aprovar e publicar',
    ownSubmission: 'Você enviou esta cifra e pode aprová-la ou recusá-la.',
    approved: 'Cifra aprovada e publicada.',
    rejectionReason: 'Motivo da recusa',
    rejectionHint: 'O autor lê este texto.',
    reject: 'Recusar',
    rejected: 'Cifra recusada.',
    resolveReports: 'Resolver denúncias',
    removal: 'Retirada',
    justification: 'Justificativa',
    dismiss: 'Arquivar denúncias',
    dismissed: 'Denúncias arquivadas.',
    takeDown: 'Retirar do catálogo',
    takeDownEffect: 'A música some das buscas e não pode mais ser baixada.',
    takeDownSetlists: 'Repertórios que a usam mostram o item como indisponível.',
    confirmTakeDown: 'Confirmar retirada',
    takenDown: 'Música retirada do catálogo.',
    /** Os links para ouvir, que a moderação confere e corrige. */
    links: {
      title: 'Links para ouvir',
      youtube: 'Link do YouTube',
      spotify: 'Link do Spotify',
      save: 'Salvar links',
      saved: 'Links salvos.',
    },
    tags: {
      title: 'Momentos, tempos e categorias',
      save: 'Salvar marcações',
      saved: 'Marcações salvas.',
    },
    missingReason: 'Informe o motivo.',
    /** Templates de momentos enviados para todos (BR78). */
    templates: {
      title: 'Templates de momentos',
      loading: 'Carregando os templates',
      waiting: 'Templates em análise',
      nothingWaiting: 'Nenhum template em análise.',
      newTemplate: (author: string) => `Novo · enviado por ${author}`,
      update: (author: string) => `Atualização · enviada por ${author}`,
      ownSubmission: 'Você enviou este template e pode aprová-lo ou recusá-lo.',
      changes: 'O que muda na versão de todos',
      changedName: (before: string) => `Nome, antes: ${before}`,
      changedDescription: (before: string) => `Descrição, antes: ${before}`,
      addedDescription: 'Descrição nova',
      addedMoments: (moments: string) => `Entram: ${moments}`,
      removedMoments: (moments: string) => `Saem: ${moments}`,
      reordered: 'A ordem dos momentos muda.',
      approve: 'Aprovar template',
      reject: 'Recusar template',
      named: (action: string, name: string) => `${action}: ${name}`,
      rejectHint: 'O autor lê este texto.',
      reason: 'Motivo',
      published: 'Templates de todos',
      nonePublished: 'Nenhum template disponível para todos.',
      sentBy: (author: string) => `Enviado por ${author}`,
      noAuthor: 'A conta de quem enviou foi excluída',
      takeDown: 'Retirar template',
      takeDownHint:
        'Ele sai da lista de todos. Os eventos que já o usaram não mudam. O autor lê este texto.',
      history: 'Decisões sobre templates',
      noHistory: 'Nenhuma decisão sobre templates.',
      deletedTemplate: 'template excluído pelo autor',
    },
  },

  /** Papéis globais das contas, só para quem administra a plataforma (BR24). */
  administration: {
    description: 'Papéis na plataforma, separados dos papéis nos ministérios.',
    searchLabel: 'Buscar por nome ou e-mail',
    search: 'Buscar',
    loading: 'Carregando as contas',
    results: 'Contas',
    noneTitle: 'Nenhuma conta encontrada',
    noneMessage: 'Confira o nome ou o e-mail e busque de novo.',
    roles: { admin: 'Administrador', moderator: 'Moderador' },
    noRole: 'Sem papel na plataforma',
    you: 'Você',
    grant: { admin: 'Tornar administrador', moderator: 'Tornar moderador' },
    remove: { admin: 'Remover administrador', moderator: 'Remover moderador' },
    actionFor: (action: string, name: string) => `${action}: ${name}`,
    grantAdminMessage: (name: string) =>
      `${name} poderá conceder e retirar papéis de qualquer conta, inclusive a sua.`,
    removeAdminMessage: (name: string) => `${name} deixará de administrar os papéis das contas.`,
    removeOwnAdminMessage:
      'Você deixará de ver esta área. Só outra pessoa administradora pode devolver o papel.',
    lastAdministrator: 'Torne outra pessoa administradora antes de remover este papel.',
    updated: (name: string) => `Papéis de ${name} atualizados.`,
    restrictedTitle: 'Área restrita a administradores',
    restrictedMessage: 'Só quem administra a plataforma abre esta área.',
  },

  /** Os avisos de contas novas, só para quem administra a plataforma (BR85). */
  signupNotices: {
    title: 'Contas novas',
    description: 'Como você fica sabendo de quem cria conta. A escolha vale só para você.',
    push: 'Notificação a cada conta nova',
    pushNote: 'Chega aos aparelhos em que você ativou os avisos, no Perfil.',
    email: 'Resumo diário por e-mail',
    emailNote: 'De manhã, com as contas do dia anterior. Sem contas novas, não há e-mail.',
    loading: 'Carregando os avisos',
  },

  /** Quanto o Cecília é usado, para quem administra a plataforma (BR57). */
  usage: {
    description:
      'Só totais, sem nomes nem conteúdo. As contas da equipe e de teste não entram na conta.',
    loading: 'Carregando o uso',
    regular: (regular: number, ministries: number) => {
      if (ministries === 0) return 'Nenhum ministério ainda.';
      const verb = regular === 1 ? 'publicou' : 'publicaram';
      const noun = ministries === 1 ? 'ministério' : 'ministérios';
      return `${regular} de ${ministries} ${noun} ${verb} em 3 das últimas 4 semanas.`;
    },
    regularHint: 'É o número que mostra se o app entrou na rotina. A semana atual fica fora dele.',
    accounts: (count: number) => (count === 1 ? '1 conta no total.' : `${count} contas no total.`),
    questions: {
      habit: 'Os ministérios voltam?',
      arrival: 'Chega gente nova?',
      teams: 'As equipes crescem?',
    },
    average: (recent: number, previous: number | null) => {
      const text = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
      const now = `Média de ${text(recent)} por semana nas últimas 4`;
      return previous === null ? `${now}.` : `${now}; nas 4 anteriores, ${text(previous)}.`;
    },
    noAverage: 'Ainda sem 4 semanas para comparar.',
    weekCount: (monday: string, count: string) => `Semana de ${monday}: ${count}`,
    /** O que o leitor de tela diz no lugar das barras. */
    chart: (metric: string, summary: string) =>
      `Gráfico de ${metric}. ${summary} Os números de cada semana estão mais abaixo.`,
    unfinishedBar:
      'A última barra, em cor mais fraca, é a semana em andamento e fica fora da média.',
    recordedSince: (monday: string) => `Registrado desde a semana de ${monday}.`,
    byWeek: 'Uso por semana',
    week: 'Semana de',
    unfinished: (monday: string) => `${monday}, em andamento`,
    notRecorded: 'Sem registro',
    metrics: {
      activeMinistries: 'Ministérios que publicaram',
      setlistsPublished: 'Repertórios publicados',
      eventsCreated: 'Eventos criados',
      signUps: 'Contas novas',
      firstEvents: 'Contas com o primeiro evento',
      invitationsCreated: 'Convites gerados',
      ministryEntries: 'Entradas em ministérios',
    },
  },

  /** Preenchimento dos links do YouTube e do Spotify pela administração (ADR-032, BR25). */
  linkFill: {
    title: 'Preencher links',
    description:
      'Busca nas APIs oficiais do YouTube e do Spotify os links das músicas publicadas que ainda não os têm. Só entra o link que confere com o título e o intérprete, e só em campo vazio. A moderação continua podendo trocar qualquer link.',
    request: 'Preencher links',
    requesting: 'Pedindo…',
    requested: 'Pedido registrado. O preenchimento segue em segundo plano.',
    loading: 'Carregando o andamento',
    running:
      'Preenchimento em andamento. Pode levar vários dias: os serviços limitam as buscas por dia.',
    completed: 'O último pedido terminou. Peça de novo para buscar as músicas que sobraram.',
    neverRequested: 'Nenhum pedido foi feito ainda.',
    unavailableTitle: 'Sem chaves no servidor',
    unavailable:
      'O servidor não tem as chaves do YouTube nem do Spotify. Peça a quem opera o servidor que as configure.',
    serviceUnavailable: 'Sem chave no servidor',
    withoutLink: 'Sem link',
    unsearched: 'Ainda não buscadas',
    filled: 'Gravados neste pedido',
    failed: 'Buscas com falha',
    pausedUntil: (time: string) => `Em espera até ${time}`,
    restrictedMessage: 'Só quem administra a plataforma pede o preenchimento de links.',
  },

  /** Palavras que se repetem pelas telas. */
  common: {
    /** Aparece na busca e na prévia do link enviado: diz o que o app faz a quem nunca o viu. */
    appDescription:
      'Monte o repertório da missa com cifras no tom certo e calendário litúrgico, e compartilhe com o seu ministério de música.',
    incompleteConfiguration: 'Configuração incompleta',
    simulated: 'Simulado',
    cancel: 'Cancelar',
    appName: 'Cecília',
    appTagline: 'Do ensaio ao altar, o repertório do seu ministério.',
    email: 'E-mail',
    password: 'Senha',
    saving: 'Salvando…',
    back: 'Voltar',
    close: 'Fechar',
    tryAgain: 'Tentar de novo',
    loading: 'Carregando',
    mock: 'Mock',
    demo: 'Demonstração',
  },
  navigation: {
    warmup: 'Treino vocal',
    /** Grupos da barra lateral. */
    groups: {
      ministry: 'Ministério',
      songs: 'Para tocar',
      account: 'Conta',
      admin: 'Administração',
    },
    home: 'Início',
    playlists: 'Playlists',
    ministry: 'Ministério',
    profile: 'Perfil',
    sidebar: 'Barra lateral',
    main: 'Principal',
    sections: 'Seções',
    currentMinistry: 'Ministério em uso',
    signOut: 'Sair',
    backTo: (place: string) => `Voltar para ${place}`,
    notFound: 'Tela não encontrada',
    notFoundHint: 'O endereço que você abriu não existe no app.',
    goHome: 'Ir para o início',
    openingApp: 'Abrindo Cecília',
    openLocalCopies: 'Abrir as cópias deste aparelho',
    skipToContent: 'Pular para o conteúdo',
    events: 'Eventos',
    library: 'Biblioteca',
    calendar: 'Calendário',
    downloads: 'Downloads',
    androidApp: 'Baixar o app',
    support: 'Apoiar o Cecília',
    moderation: 'Moderação',
    users: 'Usuários',
    usage: 'Uso',
    ministries: 'Ministérios',
    tuner: 'Afinador',
    metronome: 'Metrônomo',
  },
  joining: {
    createMinistry: 'Criar ministério',
    creatorRole: 'Você será a coordenação, com todas as permissões.',
    ministryName: 'Nome do ministério',
    missingMinistryName: 'Informe o nome do ministério.',
    joinTitle: 'Entrar com convite',
    receivedLink: 'Convite de ministério',
    signInForLink: 'Entre ou crie uma conta para aceitar o convite.',
    openingLink: 'Abrindo convite…',
    invitedTo: (ministry: string) => `Você recebeu um convite para entrar em ${ministry}.`,
    invitedAs: (role: string) => `Seu papel será ${role}.`,
    /** Quem abre o convite de um ministério em que já está. */
    alreadyMember: (ministry: string) => `Você já participa de ${ministry}.`,
    openMinistry: 'Abrir o ministério',
    notNow: 'Agora não',
    invalidLink: 'Este link de convite está incompleto ou inválido.',
    sessionFailure: 'Não foi possível verificar a sessão.',
    retryLink: 'Tentar novamente',
    /** Seguido do código de demonstração. */
    tryTheCode: 'Para testar, use o código',
    invitationCode: 'Código do convite',
    /** Abre o convite digitado, para a pessoa confirmar depois. */
    seeInvitation: 'Ver convite',
    joinMinistry: 'Entrar no ministério',
    joiningMinistry: 'Entrando…',
  },
  profile: {
    title: 'Perfil',
    /** As duas partes da tela na web: o que acompanha a pessoa e o que fica no aparelho. */
    yourAccount: 'Sua conta',
    yourLists: 'Suas listas',
    momentTemplatesDetail: 'Listas prontas para retiro, casamento e ensaio',
    thisDevice: 'Neste aparelho',
    platformRoles: {
      title: 'Papéis na Cecília',
      moderator: 'Moderação',
      admin: 'Administração',
    },
    appearance: 'Aparência',
    appearanceNote: 'O tema e as cores ficam guardados neste aparelho.',
    settingsList: 'Avisos e aparência',
    notificationsDetail: 'Repertório e início do evento',
    shortTheme: 'Tema',
    preferences: 'Preferências deste aparelho',
    theme: 'Tema do aplicativo',
    themes: { system: 'Do sistema', light: 'Claro', dark: 'Escuro' },
    colors: 'Cores',
    palettes: {
      cecilia: 'Cecília',
      orange: 'Laranja quente',
      green: 'Verde vivo',
      teal: 'Azul-petróleo',
      classic: 'Clássico',
    },
    showChords: 'Mostrar acordes no modo músico',
    moreSections: 'Mais seções',
  },
  /** Os avisos por notificação push, no Perfil (BR44, BR45). */
  notifications: {
    title: 'Notificações',
    accountNote: 'Valem para a conta, em todos os aparelhos onde os avisos estiverem ativados.',
    setlist: 'Lembrar de publicar o repertório',
    setlistNote: 'Enquanto o evento não tem repertório publicado, até ele começar.',
    setlistLead: 'Começar a lembrar',
    setlistRepeat: 'Repetir',
    start: 'Avisar antes do início',
    startLead: 'Quando avisar',
    daysBefore: (days: number) => (days === 1 ? '1 dia antes' : `${days} dias antes`),
    /** `null` é avisar uma vez só. */
    repeats: (hours: number | null) =>
      hours === null
        ? 'Uma vez'
        : hours === 24
          ? 'Todo dia'
          : hours % 24 === 0
            ? `A cada ${hours / 24} dias`
            : `A cada ${hours} horas`,
    minutesBefore: (minutes: number) =>
      minutes % 1440 === 0
        ? minutes === 1440
          ? '1 dia antes'
          : `${minutes / 1440} dias antes`
        : minutes % 60 === 0
          ? minutes === 60
            ? '1 hora antes'
            : `${minutes / 60} horas antes`
          : `${minutes} minutos antes`,
    /** Resumo do lembrete de repertório: o primeiro aviso e a repetição, em texto corrido. */
    setlistSummary: (lead: string, repeat: string | null) =>
      repeat === null
        ? `Você recebe um aviso ${lead}, uma vez só.`
        : `Você recebe o primeiro aviso ${lead} e depois ${repeat.toLowerCase()}, até publicar.`,
    startSummary: (lead: string) => `Você recebe um aviso ${lead} do início.`,
    roster: 'Avisar sobre a escala',
    rosterNote:
      'Quando escalarem você ou a data mudar, 3 dias e 1 dia antes se faltar a sua resposta, e quando alguém que você escalou não puder ir.',
    saved: 'Escolha salva na sua conta.',
    saveFailed: 'Não foi possível salvar a escolha. Tente de novo.',
    loadFailed: 'Não foi possível carregar as notificações.',
    device: {
      title: 'Avisos neste aparelho',
      on: 'Os avisos chegam a este aparelho enquanto você estiver nesta conta.',
      off: 'Os avisos não chegam a este aparelho.',
      activate: 'Ativar neste aparelho',
      deactivate: 'Desativar neste aparelho',
      activating: 'Ativando os avisos',
      unavailable: 'Os avisos por notificação ainda não estão disponíveis.',
      denied: 'Sem a permissão de notificações, os avisos não chegam. Você pode tentar de novo.',
      blocked:
        'As notificações do Cecília estão bloqueadas neste aparelho. Libere nas configurações para receber os avisos.',
      openSettings: 'Abrir configurações',
      unsupported: 'Este aparelho não recebe notificações.',
      failed: 'Não foi possível mudar os avisos neste aparelho. Tente de novo.',
    },
    /** O mesmo bloco na web, em que a permissão é do site e quem a guarda é o navegador. */
    browser: {
      title: 'Avisos neste navegador',
      on: 'Os avisos chegam a este navegador enquanto você estiver nesta conta.',
      off: 'Os avisos não chegam a este navegador. Ao ativar, ele pode pedir a sua permissão.',
      activate: 'Ativar neste navegador',
      deactivate: 'Desativar neste navegador',
      activating: 'Ativando os avisos',
      unavailable: 'Os avisos por notificação ainda não estão disponíveis.',
      denied: 'Sem a permissão de notificações, os avisos não chegam. Você pode tentar de novo.',
      blocked:
        'As notificações do Cecília estão bloqueadas neste navegador. Clique no ícone ao lado do endereço do site, permita as notificações e tente de novo.',
      unsupported:
        'Este navegador não recebe notificações. Você pode ativar os avisos em outro navegador ou no aplicativo.',
      failed: 'Não foi possível mudar os avisos neste navegador. Tente de novo.',
    },
    /** O nome do canal nas configurações de notificação do Android. */
    channelName: 'Lembretes',
  },
  /** A página pública sobre a exclusão de conta (ADR-022). */
  legal: {
    title: 'Privacidade e termos',
    inForce: 'Em vigor desde 30 de dezembro de 2026.',
    contact: 'Contato',
    contactIntro: 'Fernando Afonso de Souza Dias',
    contactEmail: 'appcecilia2027@gmail.com',
    privacy: {
      title: 'Privacidade',
      sections: [
        {
          title: 'Quem cuida dos seus dados',
          paragraphs: [
            'Fernando Afonso de Souza Dias é o responsável pelo Cecília e pelas decisões sobre os seus dados pessoais. Para dúvidas e pedidos, use o contato no fim desta página.',
          ],
        },
        {
          title: 'O que usamos e para quê',
          paragraphs: [
            'Conta: nome, e-mail e senha, guardada de forma que ninguém consiga lê-la. Se você entra com o Google, guardamos o identificador da sua conta Google. Servem para entrar, recuperar o acesso e avisar sobre a exclusão da conta.',
            'Ministérios e eventos: participação, funções, títulos, datas, horários, locais e repertórios. Servem para organizar a equipe e mostrar a cada pessoa o que ela pode ver.',
            'Escala de músicos: as funções de cada pessoa no evento, se ela vai e, se quiser contar, o motivo de não ir. Servem para a equipe saber com quem conta e para enviar os avisos.',
            'Anotações nas músicas: as orientações que a equipe escreve no repertório e os lembretes que você escreve para si. Servem para cada pessoa saber o que fazer em cada música.',
            'Convidados de um evento: quem aceitou tocar sem entrar no ministério, e quando. Serve para dar acesso ao evento e para a coordenação saber quem entrou.',
            'Biblioteca: as cifras que você envia, as denúncias e as decisões da moderação. Servem para manter e corrigir as músicas.',
            'Segurança: o endereço de rede e o e-mail contam as tentativas de acesso, para evitar abusos. Registros técnicos, como horário, operação e resultado, ajudam a encontrar falhas.',
            'Uso do Cecília: contamos por semana contas novas, eventos, repertórios publicados, convites e entradas em ministérios. Quem administra vê só os totais, sem nomes nem conteúdo. Serve para saber se o app ajuda e o que melhorar.',
            'Contas novas: quem administra o Cecília recebe um aviso com o primeiro nome e a inicial do sobrenome de quem criou a conta, por notificação e por e-mail. Serve para acompanhar a chegada das pessoas e perceber contas falsas.',
            'O Cecília não vende seus dados nem mostra anúncios.',
          ],
        },
        {
          title: 'Informações sobre religião',
          paragraphs: [
            'Participar de um ministério, de um evento ou de um repertório pode revelar sua religião. Só informe o que quiser que a equipe veja e confira quem tem acesso antes de compartilhar.',
          ],
        },
        {
          title: 'Quem pode ver',
          paragraphs: [
            'Os membros de um ministério veem as informações do grupo, conforme a função de cada um. O seu espaço pessoal é só seu.',
            'Na escala, os membros do ministério veem quem foi escalado e quem vai. O motivo de não ir aparece só para quem gerencia os eventos e para a própria pessoa. É opcional: não escreva ali o que não quiser contar.',
            'As anotações da equipe aparecem para os membros do ministério e para os convidados do evento. Os seus lembretes nas músicas, só para você. O link de repertório não mostra nenhum dos dois.',
            'As músicas aprovadas ficam na Biblioteca, para quem tem conta. A moderação vê os envios e as denúncias.',
            'Os seus templates de momentos são só seus. Se você compartilhar um, a moderação vê o seu nome e, depois de aprovado, quem tem conta vê o template, sem o seu nome. Não escreva nele nomes de pessoas.',
            'Quem recebe um link de repertório, mesmo sem conta, vê as músicas, o nome, o tipo e a data do evento e o nome do ministério, ou o seu, se ele vier do espaço pessoal. Quem o recebeu pode encaminhá-lo. Parar de compartilhar fecha os links, mas não apaga as cópias já feitas.',
            'Quem recebe um link de convite para tocar num evento, mesmo sem conta, vê o nome do ministério, ou o seu, se o evento for do espaço pessoal, e o nome, o tipo, a data, o horário e o local do evento. Quem o recebeu pode encaminhá-lo. Se você aceitar um convite, seu nome aparece para quem gerencia os eventos do ministério.',
          ],
        },
        {
          title: 'Serviços que usamos',
          paragraphs: [
            'A Fly.io hospeda o Cecília e o banco de dados, em São Paulo. Os e-mails de recuperação de senha e de exclusão da conta, e o resumo de contas novas para quem administra, são enviados pelo Gmail, do Google.',
            'A entrada com o Google e os avisos no Android usam serviços do Google. Os avisos no navegador passam pelo serviço de notificações dele. O título e o horário do evento podem aparecer na tela bloqueada.',
            'Essas empresas podem tratar dados fora do Brasil. Links para outros sites, como YouTube e Spotify, seguem as regras deles.',
          ],
        },
        {
          title: 'Microfone',
          paragraphs: [
            'O afinador e o Treino vocal usam o microfone, com sua permissão, só para reconhecer as notas do instrumento ou da voz. O som é analisado no próprio aparelho e descartado em seguida. O Cecília não grava nem envia o áudio. O microfone desliga quando você sai desses recursos ou deixa o app em segundo plano.',
            'Você pode negar ou retirar a permissão nas configurações do aparelho ou do navegador. O afinador e as medições da voz param, e o resto do Cecília continua funcionando.',
            'As escolhas do Treino vocal, como o nível de cada treino e a sua extensão, se você a salvar, ficam só neste aparelho ou navegador. Quem o usar pode vê-las, mesmo após trocar de conta. Para apagar a extensão, abra “Minha extensão” no Treino vocal e escolha “Voltar para grave, média ou aguda”.',
          ],
        },
        {
          title: 'No seu aparelho',
          paragraphs: [
            'O navegador usa cookies só para manter e proteger sua sessão. Seu nome, seu e-mail e os repertórios baixados, com as anotações, ficam no aparelho para funcionar sem internet. Saia da conta em aparelhos compartilhados.',
          ],
        },
        {
          title: 'Idade mínima',
          paragraphs: [
            'O Cecília é para quem tem 13 anos ou mais. De 13 a 17 anos, o uso depende da autorização da mãe, do pai ou de outro responsável legal.',
            'O responsável pode pedir para ver, corrigir ou excluir os dados do menor pelo contato no fim desta página.',
          ],
        },
        {
          title: 'Por quanto tempo guardamos',
          paragraphs: [
            'Guardamos os dados enquanto a conta existir. Ao pedir a exclusão, você tem 15 dias para desistir. Depois, nome, e-mail, senha, vínculo com o Google, playlists, templates de momentos, lembretes nas músicas e espaço pessoal são eliminados. O template já aprovado para todos fica, sem o seu nome.',
            'O motivo de não ir a um evento é apagado 30 dias depois dele. Some antes se a data mudar, se a pessoa responder que vai ou se ela sair da escala.',
            'Se você é convidado de um evento, esse registro é apagado quando você sai do evento ou quando a conta é eliminada. Se a coordenação tirar você, guardamos a data da retirada, para que os links antigos não deem acesso de novo.',
            'Eventos e repertórios do ministério, músicas enviadas e registros da moderação podem continuar, sem o seu nome no cadastro. Cópias de segurança e registros técnicos ainda podem conter dados por algum tempo depois da exclusão.',
          ],
        },
        {
          title: 'Seus direitos',
          paragraphs: [
            'Você pode pedir a confirmação do uso, o acesso, a correção, a cópia ou a exclusão dos seus dados, e se opor a um uso. Podemos confirmar sua identidade antes de responder. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).',
          ],
        },
        {
          title: 'Mudanças neste aviso',
          paragraphs: ['Se este aviso mudar, a data no início da página muda junto.'],
        },
      ],
    },
    terms: {
      title: 'Termos de uso',
      sections: [
        {
          title: 'O serviço',
          paragraphs: [
            'O Cecília ajuda a organizar músicas, eventos e repertórios, sozinho ou em equipe. Ele é oferecido por Fernando Afonso de Souza Dias. Ao criar uma conta, você concorda com estes termos.',
          ],
        },
        {
          title: 'Sua conta',
          paragraphs: [
            'Use sua própria conta, com dados corretos, e mantenha a senha em segredo. Avise pelo contato no fim desta página se achar que alguém entrou nela.',
          ],
        },
        {
          title: 'Idade mínima',
          paragraphs: [
            'O Cecília é para quem tem 13 anos ou mais. De 13 a 17 anos, é preciso ter autorização da mãe, do pai ou de outro responsável legal, que também responde pelo uso da conta.',
          ],
        },
        {
          title: 'Trabalho em equipe',
          paragraphs: [
            'As ações disponíveis em cada ministério dependem das permissões atribuídas a você. Respeite a privacidade dos outros participantes e evite colocar endereços residenciais nos eventos.',
            'Ao compartilhar convites e repertórios, confira os destinatários. Arquivos exportados podem continuar com quem os recebeu mesmo depois de você excluir a conta.',
          ],
        },
        {
          title: 'Biblioteca',
          paragraphs: [
            'As cifras enviadas passam pela moderação antes de aparecer na Biblioteca e podem ser corrigidas ou retiradas. Se encontrar um erro ou conteúdo indevido, denuncie na página da música.',
          ],
        },
        {
          title: 'O que não é permitido',
          paragraphs: [
            'Não acesse contas ou dados de outras pessoas sem permissão, não prejudique o funcionamento do serviço e não envie conteúdo ilegal, ofensivo ou enganoso. Se discordar de uma decisão da moderação, escreva para o contato no fim desta página.',
          ],
        },
        {
          title: 'Limites do serviço',
          paragraphs: [
            'O calendário litúrgico e as sugestões de músicas são um apoio. Confirme com a sua comunidade antes da celebração.',
            'O serviço pode falhar ou ficar fora do ar, e um aviso pode não chegar. Baixe o repertório e confira a agenda antes do evento. A cópia baixada vale por até 7 dias sem internet.',
          ],
        },
        {
          title: 'Preço',
          paragraphs: [
            'O Cecília é gratuito hoje. Se um dia houver recurso pago, você será avisado antes, e nada será cobrado sem a sua concordância.',
          ],
        },
        {
          title: 'Sair ou excluir a conta',
          paragraphs: [
            'Você pode excluir sua conta no Perfil quando quiser e tem 15 dias para desistir. O aviso de privacidade explica o que é eliminado.',
          ],
        },
        {
          title: 'Mudanças nestes termos',
          paragraphs: [
            'Se estes termos mudarem, a data no início da página muda junto. Nada aqui reduz os direitos que a lei garante a você.',
          ],
        },
      ],
    },
  },
  deletionPage: {
    pageTitle: 'Excluir conta',
    title: 'Excluir sua conta',
    requested: (days: number) =>
      `Pedido registrado. Você tem ${days} dias para desistir. Entrar de novo nesse prazo cancela o pedido. Depois, a exclusão é processada automaticamente.`,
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
    contentStays:
      'Repertórios e eventos continuam no ministério, sem o seu nome. O que está no seu espaço pessoal é apagado junto.',
    recordsKept:
      'Os registros de moderação são guardados enquanto a música estiver publicada e por mais 5 anos, mesmo depois da exclusão.',
    signInToRequest: 'Entrar para pedir a exclusão',
    goHome: 'Ir para o início',
  },
  /** Painel só da demonstração. */
  demoTools: {
    banner:
      'Modo demonstração, com dados fictícios. Publicações e downloads são simulados e somem ao recarregar.',
    offlineSimulated: 'Sem conexão (simulado)',
    title: 'Ferramentas da demonstração',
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

  /** O controle de tom. Os nomes das notas não se traduzem aqui. */
  keys: {
    lower: 'Baixar meio tom',
    raise: 'Subir meio tom',
    original: (key: string) => `Tom original: ${key}`,
    changedFrom: (key: string, original: string) => `${key}, original ${original}`,
    chooseAnother: (control: string, key: string) => `${control}: ${key}. Escolher outro tom`,
  },
  library: {
    description: 'Cifras publicadas para qualquer pessoa cadastrada.',
    demoDescription: 'Cifras fictícias publicadas para qualquer pessoa cadastrada.',
    contribute: 'Contribuir com cifra',
    search: 'Buscar por título ou artista',
    moment: 'Momento',
    season: 'Tempo litúrgico',
    theme: 'Categoria',
    genre: 'Gênero',
    all: 'Todos',
    allThemes: 'Todas',
    searching: 'Buscando músicas',
    noneTitle: 'Nenhuma música encontrada',
    noneMessage: 'Ajuste a busca ou os filtros, ou contribua com uma cifra autorizada.',
    results: 'Músicas',
    pages: 'Páginas',
    previousPage: 'Página anterior',
    nextPage: 'Próxima página',
    /** Os botões das páginas no celular, que leem o nome inteiro. */
    previousPageShort: 'Anterior',
    nextPageShort: 'Próxima',
    pageOf: (page: number, total: number) => `Página ${page} de ${total}`,
    artists: 'Artistas',
    /** A escolha do que a busca mostra: músicas e artistas juntos ou separados. */
    searchIn: {
      label: 'Mostrar na busca',
      all: 'Tudo',
      songs: 'Músicas',
      artists: 'Artistas',
    },
    artistsFound: (count: number) =>
      count === 1 ? '1 artista' : `${count.toLocaleString('pt-BR')} artistas`,
    seeAllArtists: (count: number) => `Ver os ${count.toLocaleString('pt-BR')} artistas`,
    noArtistsTitle: 'Nenhum artista encontrado',
    noArtistsMessage: 'Busque pelo começo de uma palavra do nome, ou veja as músicas.',
    exploreByCategory: 'Explore por categoria',
    massMoments: 'Momentos da missa',
    massSeasons: 'Tempos litúrgicos',
    songsOf: (name: string) => `Músicas de ${name}`,
    seeAll: 'Ver todas',
    seeAllOf: (name: string) => `Ver todas de ${name}`,
    seeCatalog: (count: number) =>
      count === 1 ? 'Ver a única música' : `Ver todas as ${count.toLocaleString('pt-BR')} músicas`,
    resultsTitle: 'Resultados',
    allSongs: 'Todas as músicas',
    found: (count: number) =>
      count === 1 ? '1 música' : `${count.toLocaleString('pt-BR')} músicas`,
    activeFilters: 'Filtros ativos',
    searchFilter: (query: string) => `Busca: ${query}`,
    removeFilter: (name: string) => `Remover filtro ${name}`,
    clearFilters: 'Limpar filtros',
    backToDiscovery: 'Explorar a Biblioteca',
    originalKey: (key: string) => `Tom ${key}`,
    /** Rótulo do tom na linha da música, sobre o tom escrito como na cifra. */
    keyLabel: 'Tom',
    revision: (revision: number) => `Revisão ${revision}`,
  },
  /** A música principal e as versões dela: outro artista, simplificada, riff e só a letra (BR58). */
  versions: {
    label: 'Versões',
    of: (song: string) => `Versões de ${song}`,
    count: (count: number) => (count === 1 ? '1 versão' : `${count} versões`),
    principal: 'Principal',
    kinds: { complete: 'Completa', simplified: 'Simplificada', riff: 'Riff' },
    lyrics: 'Só a letra',
    /** O selo na Biblioteca e na página da música, que a principal não tem. */
    badges: { complete: 'Versão', simplified: 'Versão simplificada', riff: 'Versão riff' },
    /** Os números da tablatura são casas do braço, e não acordes que o app saiba transpor. */
    tabFixed: (key: string) => `A tablatura não muda com o tom: está escrita em ${key}.`,
    choice: {
      label: 'Esta música é',
      principal: 'Principal',
      version: 'Versão de outra música',
      hint: 'Escolha "Versão de outra música" se ela já está na Biblioteca: por outro artista, simplificada ou só o riff.',
      search: 'Buscar a música principal',
      results: 'Músicas encontradas',
      none: 'Nenhuma música encontrada com esse nome.',
      choose: (title: string, artist: string) => `Escolher ${title}, de ${artist}`,
      chosen: (title: string, artist: string) => `Versão de ${title}, de ${artist}`,
      change: 'Escolher outra música',
      kind: 'O que esta versão traz',
      missing: 'Escolha a música principal ou marque esta como principal.',
    },
    editor: {
      title: 'Principal ou versão',
      save: 'Salvar associação',
      saved: 'Associação salva.',
    },
  },
  /** A página de um artista: as músicas publicadas com aquele nome. */
  artist: {
    title: 'Artista',
    loading: 'Carregando o artista',
    songCount: (count: number) => (count === 1 ? '1 música' : `${count} músicas`),
    backToLibrary: 'Voltar para a biblioteca',
    songs: 'Músicas do artista',
    search: 'Buscar nas músicas deste artista',
    noneMessage: 'Nenhuma música deste artista combina com a busca e os filtros.',
    notFoundTitle: 'Artista não encontrado',
    notFoundMessage: 'Não há músicas publicadas com esse nome de artista.',
    open: (name: string) => `Ver músicas de ${name}`,
  },
  song: {
    title: 'Música',
    loading: 'Carregando a música',
    proposeVersion: 'Propor correção',
    revisionCount: (count: number) => (count === 1 ? '1 revisão' : `${count} revisões`),
    rejected: 'Envio recusado pela moderação',
    proposalTitle: 'Correção em moderação',
    proposalNotice: (key: string) =>
      `A cifra publicada continua valendo até a análise. Sua proposta, no tom ${key}:`,
    readingAdjustments: 'Ajustes de leitura',
    readingKey: 'Tom para leitura',
    readingKeyHint: (original: string) => `Muda apenas a sua leitura. Tom original: ${original}.`,
    openMusicianMode: 'Abrir no modo músico',
    share: {
      title: 'Compartilhar a música',
      linkLabel: 'Link da música',
      note: 'Quem abrir o link precisa entrar com uma conta na Cecília.',
      /** `artist` vem vazio quando a música não tem o crédito. */
      message: (title: string, artist: string) =>
        `Veja a música “${title}”${artist && `, de ${artist}`}.\n\nEla está no Cecília, app de repertórios e cifras. Para abrir o link, entre ou crie uma conta.`,
      copyLink: 'Copiar link da música',
      shareLink: 'Compartilhar link da música',
    },
  },
  /** Desenhos dos acordes no violão, acima da cifra. Cordas numeradas da mais aguda (1) à mais grave (6). */
  chordDiagrams: {
    title: 'Acordes da música',
    /** Folha do desenho de um acorde tocado na cifra, no modo músico do app. */
    sheetTitle: (name: string) => `Acorde ${name}`,
    show: (name: string) => `Ver o desenho de ${name}`,
    /** Embaixo do desenho, quando o acorde tem outras formas (BR86). */
    shape: (number: number, count: number) => `Forma ${number}/${count}`,
    changeShape: (name: string, number: number, count: number) =>
      `Forma ${number}/${count} de ${name}. Ver outra`,
    diagram: (name: string, parts: readonly string[]) => `${name}: ${parts.join(', ')}`,
    fromFret: (fret: number) => `a partir da casa ${fret}`,
    barre: (fret: number, from: number, to: number) =>
      `pestana na casa ${fret}, da corda ${from} à corda ${to}`,
    muted: (string: number) => `corda ${string} abafada`,
    open: (string: number) => `corda ${string} solta`,
    fretted: (string: number, fret: number, finger: number) =>
      `corda ${string} na casa ${fret} com o dedo ${finger}`,
  },
  /** Desenhos do acorde no baixo, no modo músico (BR68). */
  bassDiagrams: {
    title: 'Notas do baixo',
    sheetTitle: (name: string) => `${name} no baixo`,
    show: (name: string) => `Ver ${name} no baixo`,
    legend: 'T: tônica. 3, 5 e 8: terça, quinta e oitava. A nota cheia é a do baixo.',
    diagram: (name: string, played: string, others: readonly string[]) =>
      `${name} no baixo: toque a ${[played, ...others].join('; ')}`,
    note: (degree: number, place: string) => `${BASS_DEGREES[degree] ?? 'nota'}, ${place}`,
    open: (string: number) => `corda ${string} solta`,
    fretted: (string: number, fret: number) => `corda ${string} na casa ${fret}`,
    /** Dentro da bolinha: cabe um caractere. */
    degreeShort: (degree: number) => (degree === 1 ? 'T' : String(degree)),
  },
  report: {
    open: 'Denunciar música',
    sent: 'Denúncia enviada. A moderação vai analisar.',
    reason: 'Motivo da denúncia',
    reasonHint: 'Ex.: falta de autorização ou conteúdo impróprio.',
    send: 'Enviar denúncia',
    giveUp: 'Desistir',
  },
  editor: {
    newTitle: 'Nova cifra',
    newVersionTitle: 'Correção',
    simulatedSubmission: 'Envio simulado',
    onlyAuthorized: 'Envie somente conteúdo que você tem autorização para compartilhar.',
    title: 'Título',
    artist: 'Artista ou autor',
    /** Do segundo artista em diante; o primeiro campo mantém o rótulo simples. */
    artistN: (position: number) => `Artista ou autor ${position}`,
    addArtist: 'Adicionar artista',
    removeArtist: (position: number) => `Remover artista ${position}`,
    /** Botão da sugestão de artista já cadastrado, no app. */
    useArtist: (name: string) => `Usar artista ${name}`,
    originalKey: 'Tom original',
    chordPro: 'Cifra em ChordPro',
    chordProHint: 'Acordes entre colchetes antes da sílaba, ex.: [G]palavra.',
    /** Texto de exemplo no campo vazio, em ChordPro. */
    example: '{start_of_chorus: Refrão}\n[G]Escreva a sua [D]letra aqui\n{end_of_chorus}',
    problems: 'Problemas na cifra',
    preview: 'Prévia',
    previewKey: 'Tom da prévia',
    previewEmpty: 'A prévia aparece enquanto você escreve.',
    moments: 'Momentos indicados',
    seasons: 'Tempos litúrgicos indicados',
    seasonsHint: 'Sem marcar nenhum, a música vale para qualquer tempo.',
    themes: 'Categorias',
    themesHint:
      'Marque Missa para indicar o momento e o tempo litúrgico; as outras servem a retiros e a outros momentos. Resenha/Fraternidade é para músicas de fora da liturgia, como MPB, rock e pop: ao marcá-la, as outras categorias saem, e vice-versa. É opcional.',
    genres: 'Gênero',
    genresHint: 'Marque um ou mais. É opcional.',
    youtube: 'Link do YouTube (opcional)',
    spotify: 'Link do Spotify (opcional)',
    linksHint: 'Onde ouvir a música. A moderação confere junto com a cifra.',
    versionLinksHint:
      'Em branco, o link atual não muda. O novo link só vale na música quando a moderação aprovar esta correção.',
    versionTagsHint:
      'Os artistas e as marcações vêm como estão hoje e só mudam na música quando a moderação aprovar esta correção.',
    declaration: 'Declaro que tenho autorização para compartilhar esta letra e cifra.',
    shortDeclaration: 'Declaro que tenho autorização para compartilhar',
    submit: 'Enviar para moderação',
    submitted: 'Envio registrado: aguarda moderação.',
    viewSubmission: 'Ver envio',
    currentStays: 'A cifra publicada continua valendo até a correção ser aprovada.',
    backToSong: 'Voltar à música',
    pendingTitle: 'Há uma correção aguardando moderação',
    pendingMessage: 'Aguarde a análise antes de propor outra.',
    notAllowedTitle: 'Você não pode propor uma correção',
    notAllowedMessage: 'Só quem enviou a música ou a moderação propõe correções.',
  },

  /** O dia litúrgico nas telas de evento. Os nomes das celebrações vêm do calendário. */
  liturgy: {
    day: 'Dia litúrgico',
    chooseDate: 'Escolha a data para ver o dia no calendário.',
    enterDate: 'Informe a data para ver o dia no calendário.',
    consulting: 'Consultando o calendário',
    massTemplate: 'A missa começa com o modelo de momentos editável no próximo passo.',
    namedMomentsNextStep: {
      retreat:
        'No próximo passo você cria os momentos do retiro, cada um com quantas músicas quiser.',
      wedding:
        'No próximo passo você cria os momentos do casamento, como a entrada da noiva e as alianças, cada um com quantas músicas quiser.',
    } satisfies Record<NamedMomentsEvent, string>,
    noData: 'Sem dados litúrgicos para esta data.',
    mockCalendar: 'Calendário fictício',
    seasonAndColor: (season: string, color: string) => `${season} · Cor litúrgica: ${color}`,
  },
  setlistFile: {
    brand: 'Cecília',
    title: 'Repertório do evento',
    draft: 'Rascunho salvo',
    published: (revision: number) => `Publicado · Revisão ${revision}`,
    period: (start: string, end: string, time: string | null) =>
      `${start} até ${end}${time ? ` às ${time}` : ''}`,
    cancelled: 'Evento cancelado',
    songCount: (count: number) => (count === 1 ? '1 música' : `${count} músicas`),
    songNumber: (number: number) => `Música ${number}`,
    songUnavailable: 'Música indisponível',
    originalKey: (key: string) => `Tom original · ${key}`,
    eventKey: (key: string) => `Tom · ${key}`,
    unavailableSheet: 'Cifra indisponível no catálogo.',
    continued: (title: string) => `${title} · continuação`,
    section: { none: '', verse: 'Verso', chorus: 'Refrão', bridge: 'Ponte' },
    /** Nomes que o PowerPoint mostra no leiaute e no painel de seleção. */
    slides: {
      layout: 'Em branco',
      heading: 'Título',
      lyrics: 'Letra',
      sheet: 'Cifra',
      part: 'Parte',
    },
  },
  /** Anotações por música: as da equipe (BR71) e o lembrete particular (BR72). */
  notes: {
    team: 'Anotações da equipe',
    /** No menu da música; está contido em `teamOf`, que o leitor de tela lê. */
    action: 'Anotações',
    teamOf: (title: string) => `Anotações de ${title}`,
    teamHint: 'A equipe lê depois que você publicar o repertório.',
    audience: 'Para quem',
    everyone: 'Todos',
    text: 'Anotação',
    textHint: (max: number) => `Até ${max} letras. Ex.: entra só no refrão.`,
    save: 'Guardar no rascunho',
    change: 'Mudar',
    take: 'Tirar',
    edit: (audience: string) => `Mudar a anotação: ${audience}`,
    remove: (audience: string) => `Tirar a anotação: ${audience}`,
    yours: 'Para você',
    personal: 'Minha anotação',
    personalHint: 'Só você lê. Vale para esta música em qualquer repertório.',
    writePersonal: 'Anotar para mim',
    editPersonal: 'Mudar minha anotação',
    savePersonal: 'Salvar anotação',
    /** No modo músico, as que não são da função da pessoa ficam recolhidas. */
    more: (count: number) => `Mais ${count}`,
    moreLabel: (count: number) => (count === 1 ? 'Mais 1 anotação' : `Mais ${count} anotações`),
    less: 'Ver menos',
  },
  setlist: {
    title: 'Repertório',
    loading: 'Carregando repertório',
    publishedRevision: (revision: number) => `Publicado: revisão ${revision}`,
    notPublished: 'Ainda não publicado',
    unpublishedChanges: 'Alterações não publicadas',
    unsavedDraft: 'Rascunho não salvo',
    saved: 'Rascunho salvo.',
    published: 'Repertório publicado.',
    publishedSimulated: 'Repertório publicado (simulado).',
    emptyTitle: 'Nenhuma música no repertório',
    empty: {
      mass: 'Comece pelos momentos abaixo ou busque no catálogo.',
      rehearsal: 'Monte a lista livre do ensaio.',
      retreat: 'Crie o primeiro momento do retiro e escolha as músicas.',
      'praise-adoration': 'Monte a lista livre de louvor e adoração.',
      fellowship: 'Monte a lista da resenha com músicas de fora da liturgia.',
      novena: 'Monte a lista livre da novena.',
      wedding: 'Crie o primeiro momento do casamento e escolha as músicas.',
    } satisfies Record<EventType, string>,
    momentsWithoutSong: 'Momentos sem música',
    addIn: (moment: string) => `Adicionar em ${moment}`,
    addSong: 'Adicionar música',
    addSongTo: (moment: string) => `Adicionar música em ${moment}`,
    addSongTitle: (moment: string) => `Adicionar música: ${moment}`,
    discardAndReload: 'Descartar e recarregar',
    saveDraft: 'Salvar rascunho',
    reuse: 'Reaproveitar repertório',
    reuseHint:
      'Escolha um evento para copiar a última revisão publicada ou, se ainda não foi publicado, o rascunho salvo.',
    reuseLoading: 'Carregando eventos',
    reuseCopying: 'Copiando repertório…',
    reused: 'Repertório copiado para o rascunho.',
    templateApplied: 'Momentos do template no rascunho. Ajuste o que quiser e salve.',
    reuseNoEvents: 'Nenhum outro evento deste tipo neste espaço.',
    reuseEmptySource: 'Este evento ainda não tem músicas para copiar. Escolha outro evento.',
    exportDraft: 'Exportar rascunho salvo',
    exportPublished: 'Exportar revisão publicada',
    export: 'Exportar repertório',
    exportShort: 'Exportar',
    /** Na web, os dois arquivos aparecem juntos; no aparelho, primeiro o arquivo, depois o conteúdo. */
    exportFile: 'Formato do arquivo',
    exportPdf: 'PDF',
    exportPdfHint: 'Para imprimir ou enviar.',
    exportSlides: 'PowerPoint',
    exportSlidesHint: 'Para projetar: fundo preto, letra branca.',
    exportContent: (file: string) => `Conteúdo do ${file}`,
    exportWithChords: 'Com cifra',
    exportLyricsOnly: 'Somente letra',
    /** No fim do nome do arquivo, para não ser confundido com o publicado. */
    exportDraftMark: 'Rascunho',
    exporting: 'Preparando arquivo…',
    exportError: 'Não foi possível exportar o repertório. Tente novamente.',
    exportOffline: 'Conecte-se à internet para exportar o repertório.',
    cannotPublish: 'Seu papel permite editar, mas não pode publicar. Peça à coordenação.',
    publish: 'Publicar repertório',
    publishConfirm: 'Publicar',
    publishSimulatedConfirm: 'Publicar (simulado)',
    /** `alone`: no espaço pessoal não há membros para ver a revisão. A primeira não tem anterior. */
    revisionExplanation: (revision: number, alone: boolean) =>
      `Cria a revisão ${revision}${alone ? '' : ', visível aos membros'}.${revision > 1 ? ' A revisão anterior não muda.' : ''}`,
    nothingSent: 'Nada é enviado a um servidor real.',
    revisionConfirmation: (revision: number, alone: boolean) =>
      `Cria a revisão ${revision}${alone ? '' : ', visível aos membros'}.${revision > 1 ? ' A anterior não muda.' : ''}`,
    simulatedPublication: 'Publicação simulada.',
    awaitingTitle: 'Repertório ainda não publicado',
    awaitingMessage: 'Quando a coordenação publicar, ele aparece aqui.',
    loadingSong: 'Carregando…',
    withdrawn: 'Conteúdo retirado',
    /** Quando o título ainda não é conhecido, em "Subir música". */
    unnamedSong: 'música',
    openInLibrary: (song: string) => `Ver na Biblioteca: ${song}`,
    /** Aonde o título da música leva, para o leitor de tela. */
    titleOpensMusician: 'Abrir no modo músico',
    titleOpensLibrary: 'Abrir na Biblioteca',
    /** Ao tocar numa música com o repertório editado e não salvo. */
    leaveUnsavedTitle: 'Sair do evento sem salvar?',
    leaveUnsavedMessage:
      'O que você mudou no repertório ainda não foi salvo e pode se perder. Salve o rascunho antes de sair.',
    leaveUnsaved: 'Sair sem salvar',
    moment: 'Momento',
    momentOf: (song: string) => `Momento de ${song}`,
    noMoment: 'Sem momento',
    playMoment: 'Tocar momento',
    playMomentOf: (moment: string) => `Tocar momento: ${moment}`,
    key: 'Tom',
    capoOf: (song: string) => `Capotraste de ${song}`,
    keyNamed: (key: string) => `Tom ${key}`,
    keyOf: (song: string) => `Tom de ${song}`,
    moveUp: (song: string) => `Subir ${song}`,
    moveDown: (song: string) => `Descer ${song}`,
    repeat: (song: string) => `Repetir ${song}`,
    remove: (song: string) => `Remover ${song}`,
    itemActions: (song: string) => `Mais ações de ${song}`,
    /** Rótulos visíveis no menu de cada música; o nome acessível leva o título. */
    actions: {
      openInLibrary: 'Ver na Biblioteca',
      moveUp: 'Subir',
      moveDown: 'Descer',
      repeat: 'Repetir',
      remove: 'Remover',
      changeMoment: 'Mudar momento',
    },
    changeMomentOf: (song: string) => `Mudar momento de ${song}`,
    /** Barra de publicação: o estado do rascunho e o que os músicos veem. */
    draftUnsaved: 'Há alterações ainda não salvas.',
    draftUpToDate: 'Tudo salvo no rascunho.',
    musiciansStillSee: (revision: number) => `Os músicos ainda veem a revisão ${revision}.`,
    musiciansSee: (revision: number) => `Os músicos veem a revisão ${revision}.`,
    musiciansSeeNothing: 'Os músicos ainda não veem este repertório.',
    aloneNotPublished: 'Ainda não publicado.',
    alonePublished: (revision: number) => `Revisão ${revision} publicada.`,
    newMoment: 'Novo momento',
    newMomentName: 'Nome do novo momento',
    newMomentExample: {
      retreat: 'Ex.: Adoração',
      wedding: 'Ex.: Entrada da noiva',
    } satisfies Record<NamedMomentsEvent, string>,
    /** Abre o momento vazio, para montar a estrutura antes de escolher as músicas (BR75). */
    addMoment: 'Adicionar momento',
    emptyMoment: 'Ainda sem música.',
    chooseFirstSong: 'Escolher a primeira música',
    renameMoment: (moment: string) => `Renomear o momento ${moment}`,
    moveMomentUp: (moment: string) => `Subir o momento ${moment}`,
    moveMomentDown: (moment: string) => `Descer o momento ${moment}`,
    removeMoment: (moment: string) => `Remover o momento ${moment}`,
    removeMomentSongs: (count: number) =>
      count === 1
        ? 'Este momento tem 1 música. O que fazer com ela?'
        : `Este momento tem ${count} músicas. O que fazer com elas?`,
    keepSongs: 'Manter em "Sem momento"',
    removeSongsToo: (count: number) =>
      count === 1 ? 'Remover também a música' : 'Remover também as músicas',
    /** Ensaio com momentos (BR76). */
    clearMoments: 'Tirar a divisão em momentos',
    clearMomentsQuestion: 'Os momentos saem, e as músicas ficam na mesma ordem, numa lista só.',
    massMomentToAdd: 'Momento da missa',
    momentsLeftOut: (moments: readonly string[]) =>
      `Sem música, ${moments.length === 1 ? 'não será publicado' : 'não serão publicados'}: ${moments.join(', ')}.`,
    songsOf: (moment: string) => `Músicas de ${moment}`,
    newNameOf: (moment: string) => `Novo nome de ${moment}`,
    saveName: 'Salvar nome',
    missingMomentName: 'Informe o nome do momento.',
    momentNameTaken: 'Já existe um momento com esse nome.',
  },
  /** Cifras de mesmo título numa lista: o que as diferencia. */
  lookalikes: {
    byArtist: (artist: string) => `de ${artist}`,
    version: (revision: number) => `revisão ${revision}`,
    /** Junta-se ao nome, que o leitor de tela diz numa frase só. */
    kinds: { simplified: 'versão simplificada', riff: 'versão riff' },
    key: (key: string) => `tom ${key}`,
    option: (position: number, count: number) => `opção ${position} de ${count}`,
    versionAndKey: (revision: number, key: string) => `Revisão ${revision} · tom ${key}`,
    facts: (parts: readonly string[]) => parts.join(' · '),
    showPreview: 'Ver prévia',
    showPreviewOf: (song: string, details: readonly string[]) =>
      `Ver prévia de ${[song, ...details].join(', ')}`,
    previewOf: (song: string, details: readonly string[]) =>
      `Prévia da cifra de ${[song, ...details].join(', ')}`,
  },
  songPicker: {
    choose: 'Escolher',
    chooseSong: (song: string) => `Escolher ${song}`,
    /** Com o que distingue a música de outra da lista de mesmo título (`lookalikes`). */
    chooseSongWith: (song: string, details: readonly string[]) =>
      `Escolher ${song}, ${details.join(', ')}`,
    suggestions: 'Sugestões',
    searchingSuggestions: 'Buscando sugestões',
    noSuggestions: 'Sem sugestões para este momento. Use a busca abaixo.',
    catalogSearch: 'Busca no catálogo',
    searchCatalog: 'Buscar no catálogo',
    searching: 'Buscando',
    nothingFound: 'Nenhuma música encontrada.',
    onlyPublished: 'Somente cifras publicadas aparecem aqui.',
  },
  musician: {
    title: 'Modo músico',
    /** O acorde do tom, para entrar à capela. */
    giveKey: 'Dar o tom',
    giveKeyOf: (key: string) => `Dar o tom de ${spokenKey(key)}`,
    stopKey: 'Parar o som',
    stopKeyShort: 'Parar',
    opening: 'Abrindo o repertório',
    nothingPublishedTitle: 'Nenhum repertório publicado',
    nothingPublishedMessage: 'O modo músico usa a revisão publicada pela coordenação.',
    expiredCopy: 'Cópia baixada vencida',
    expiredMessage: (when: string) =>
      `A cópia baixada venceu em ${when}. Conecte-se para renovar o download.`,
    downloadFirst: 'Baixe o repertório antes de ficar sem conexão para tocar offline.',
    backToCopies: 'Voltar às cópias',
    offline: 'Sem conexão',
    localCopy: 'Cópia baixada',
    /** A música tocada no evento não está na lista que abriu. */
    songNotInCopy: 'A música escolhida não está na cópia baixada. O modo músico abriu na primeira.',
    songNotInSetlist:
      'A música escolhida não está neste repertório. O modo músico abriu na primeira.',
    readingSimulated: 'Lendo do servidor (simulado)',
    revision: (revision: number) => `Revisão ${revision}`,
    updateRevision: 'Atualizar para a revisão nova',
    exit: 'Sair do modo músico',
    showControls: 'Mostrar controles',
    lightTheme: 'Usar tema claro',
    darkTheme: 'Usar tema escuro',
    fullScreen: 'Tela cheia',
    exitFullScreen: 'Sair da tela cheia',
    smallerFont: 'Diminuir fonte',
    largerFont: 'Aumentar fonte',
    instrument: 'Instrumento',
    instruments: {
      guitar: 'Violão',
      'bass-4': 'Baixo 4 cordas',
      'bass-5': 'Baixo 5 cordas',
    },
    bassKey: (key: string) => `Modo Baixo: a cifra está no tom que soa, ${key}.`,
    bassKeyWithCapo: (key: string, capo: number) =>
      `Modo Baixo: a cifra está no tom que soa, ${key}. O capotraste na ${capo}ª casa é só do violão.`,
    showChords: 'Mostrar acordes',
    showChordDiagrams: 'Mostrar desenhos dos acordes',
    /** A linha acima da cifra que abre e recolhe os desenhos. */
    chordDiagrams: 'Desenhos dos acordes',
    showRiffs: 'Mostrar riffs e dedilhados',
    autoScroll: 'Rolagem automática',
    slowerScroll: 'Rolagem mais lenta',
    fasterScroll: 'Rolagem mais rápida',
    scrollSpeed: (level: number, total: number) => `Velocidade ${level} de ${total}`,
    /** Ajustes de leitura: o que sai da barra de baixo para não cobrir a cifra. */
    readingSettings: 'Ajustes de leitura',
    settingsShort: 'Ajustes',
    fontSize: 'Tamanho da letra',
    fontSizeValue: (pixels: number) => `${pixels} px`,
    scrollSpeedLabel: 'Velocidade da rolagem',
    scrollSpeedValue: (level: number, total: number) => `${level} de ${total}`,
    showSection: 'Mostrar',
    rehearsalHint: 'YouTube e Spotify sob o título',
    stageTheme: 'Tema do palco',
    themeLight: 'Claro',
    themeDark: 'Escuro',
    enterFocus: 'Entrar no modo foco',
    scrollShort: 'Rolar',
    pauseShort: 'Pausar',
    startAutoScroll: 'Rolar automaticamente',
    pauseAutoScroll: 'Pausar rolagem',
    rehearsalMode: 'Modo ensaio',
    focusMode: 'Modo foco',
    key: 'Tom',
    /** O painel do botão "Tom". */
    keyPanel: 'Tom e capotraste',
    keyHint: 'Muda só a sua leitura.',
    personalKey: (eventKey: string) => `Tom pessoal (evento: ${eventKey})`,
    backToEventKey: 'Voltar ao tom do evento',
    openingSong: 'Abrindo a música',
    songNotAvailableTitle: 'Música indisponível',
    songNotAvailableMessage: 'O modo músico da Biblioteca só abre músicas publicadas.',
    songOriginalKey: (originalKey: string) => `Tom pessoal (original: ${originalKey})`,
    backToOriginalKey: 'Voltar ao tom original',
    backToSong: 'Voltar à música',
    items: 'Itens do repertório',
    previous: 'Anterior',
    next: 'Próxima',
    position: (item: number, total: number) => `${item} de ${total}`,
    /** O que "Anterior" e "Próxima" percorrem: tudo ou só um momento (BR82). */
    choosePlayed: 'Escolher o que tocar',
    wholeSetlist: 'Todo o repertório',
    onlyOneMoment: 'Só um momento',
    songCount: (count: number) => (count === 1 ? '1 música' : `${count} músicas`),
    nextMoment: 'Próximo momento',
    nextMomentNamed: (moment: string) => `Próximo momento: ${moment}`,
    upNext: (moment: string) => `A seguir: ${moment}`,
  },
  /** Playlists pessoais (BR33 a BR36, ADR-037). */
  /** Apresentação para quem abre o app pela primeira vez (BR52). */
  /** Página pública de apresentação. As funcionalidades usam os textos de `onboarding.steps`. */
  /** Páginas abertas por momento e tempo (RF50): só título, artista e tom, para quem busca. */
  songLists: {
    title: 'Cantos para a missa',
    searchTitle: 'Cantos para a missa, por momento e tempo litúrgico',
    intro:
      'Veja os cantos da Biblioteca do Cecília para cada momento da missa e tempo litúrgico, com o tom original. Para abrir as cifras, crie uma conta.',
    byMoment: 'Por momento da missa',
    bySeason: 'Por tempo litúrgico',
    moments: {
      entrance: 'Cantos de entrada para a missa',
      penitential: 'Cantos para o ato penitencial',
      gloria: 'Cantos do Glória para a missa',
      psalm: 'Salmos para a missa',
      gospel_acclamation: 'Cantos de aclamação ao Evangelho',
      offertory: 'Cantos de ofertório para a missa',
      holy: 'Cantos do Santo para a missa',
      amen: 'Cantos do Amém para a missa',
      lamb_of_god: 'Cantos do Cordeiro de Deus para a missa',
      communion: 'Cantos de comunhão para a missa',
      thanksgiving: 'Cantos de ação de graças para a missa',
      final: 'Cantos finais para a missa',
    } satisfies Record<LiturgicalMoment, string>,
    seasons: {
      advent: 'Cantos para o Advento',
      christmas: 'Cantos para o Natal',
      ordinary: 'Cantos para o Tempo Comum',
      lent: 'Cantos para a Quaresma',
      triduum: 'Cantos para o Tríduo Pascal',
      easter: 'Cantos para o Tempo Pascal',
    } satisfies Record<LiturgicalSeason, string>,
    description: (list: string) =>
      `${list}: veja título, artista e tom original. Com uma conta no Cecília você abre as cifras, muda o tom e monta o repertório.`,
    count: (total: number) => (total === 1 ? '1 música' : `${total} músicas`),
    key: (key: string) => `Tom ${key}`,
    tagging:
      'Quem envia a cifra marca o momento e o tempo litúrgico, e a moderação do Cecília confere. Não é uma lista litúrgica oficial.',
    openSheets: 'Quer tocar uma destas?',
    openSheetsText:
      'Com uma conta, você abre a cifra, muda o tom e monta o repertório do próximo domingo. Hoje todos os recursos são gratuitos.',
    empty: 'Ainda não há músicas publicadas nesta lista.',
    allLists: 'Todas as listas',
    pages: 'Páginas da lista',
    page: (page: number, last: number) => `Página ${page} de ${last}`,
    previous: 'Página anterior',
    next: 'Próxima página',
    aboutText:
      'Veja, sem criar conta, quais cantos a Biblioteca tem para cada momento da missa e tempo litúrgico.',
    aboutLink: 'Ver os cantos',
    missingTitle: 'Lista não encontrada',
    missing: 'Confira o endereço ou volte para todas as listas.',
    failedTitle: 'Não foi possível abrir a lista',
    failed: 'Tente de novo em alguns minutos.',
    retry: 'Tentar de novo',
  },
  recommend: {
    title: 'Indicar o Cecília',
    note: 'Compartilhe a apresentação pública. O link não dá acesso ao seu ministério nem aos seus repertórios.',
    message:
      'Conheça o Cecília, app para montar o repertório da missa, com cifras no tom certo e calendário litúrgico, e compartilhar com o ministério de música.',
    share: 'Compartilhar Cecília',
    copyMessage: 'Copiar mensagem',
    copiedMessage: 'Mensagem copiada.',
    copy: 'Copiar link do Cecília',
    copied: 'Link do Cecília copiado.',
    copyFailed: 'Não foi possível copiar. Selecione o endereço acima e copie manualmente.',
    shareFailed: 'Não foi possível compartilhar. Tente copiar o link.',
  },
  follow: {
    title: 'Acompanhe o Cecília',
    note: 'Novidades do app e dicas para o ensaio e a missa.',
    openFailed: (url: string) => `Não foi possível abrir. O endereço é ${url}`,
  },
  capoCalculator: {
    title: 'Calculadora de capotraste online',
    description:
      'Descubra em qual casa colocar o capotraste para tocar com os acordes que você prefere, sem mudar o tom da música. Grátis e sem cadastro.',
    intro:
      'Escolha o tom da música. Depois, ajuste a casa ou escolha as formas que você quer tocar.',
    shapes: 'Formas que quero tocar',
    try: 'Abrir calculadora',
    octave: 'Na 12ª casa, as mesmas formas soam uma oitava acima.',
    suggestions: 'Experimente formas abertas',
    hint: 'Estas posições facilitam o acorde principal. Outros acordes da música ainda podem exigir pestana.',
    js: 'Ative o JavaScript para calcular as posições.',
  },
  transposer: {
    title: 'Transpositor de cifras online',
    description:
      'Mude o tom de uma cifra sem cadastro. Cole seu texto, suba ou desça por semitons e copie o resultado com sustenidos ou bemóis.',
    intro: 'Cole sua cifra e ajuste o tom para a sua voz. Dois semitons equivalem a um tom.',
    privacy: 'A cifra fica nesta aba. O Cecília não envia nem salva o texto.',
    source: 'Cifra original',
    sourceHint:
      'Use linhas só de acordes, como G D, (G D), G - D ou |G|D|, ou marque os acordes entre colchetes na letra, como [D/F#].',
    placeholder: 'Cole ou digite aqui a sua cifra…',
    result: 'Cifra transposta',
    empty: 'O resultado aparece aqui enquanto você digita.',
    noChords:
      'Nenhum acorde reconhecido. Use letras de A a G em maiúsculas, em linhas separadas ou entre colchetes.',
    note: 'Linhas com palavras ficam intactas, exceto acordes entre colchetes. Confira os espaçamentos e as marcações antes de tocar.',
    up: 'Subir um semitom',
    down: 'Descer um semitom',
    original: 'Tom original',
    offset: (value: number) =>
      (value > 0 ? '+' : '') + value + (Math.abs(value) === 1 ? ' semitom' : ' semitons'),
    reset: 'Voltar ao original',
    clear: 'Limpar',
    spelling: 'Acidentes',
    sharps: 'Sustenidos (♯)',
    flats: 'Bemóis (♭)',
    copy: 'Copiar resultado',
    copied: 'Cifra copiada.',
    manual: 'Copie manualmente o texto selecionado.',
    guide: 'Como transpor uma cifra',
    try: 'Abrir transpositor',
    back: 'Conheça o Cecília',
    invitation: 'Experimente outro tom antes do ensaio',
    invitationText:
      'Transponha sua cifra no navegador sem criar conta. O original fica ao lado do resultado.',
    js: 'Ative o JavaScript para transpor sua cifra no navegador.',
  },
  /** O manual do usuário (BR70), num arquivo próprio pelo tamanho. */
  manual: ptBRManual,
  guides: {
    title: 'Guias para músicos',
    back: 'Conheça o Cecília',
    related: 'Continue lendo',
    practice: 'Experimente no Cecília',
    help: 'Ver tutoriais',
    repertoire: {
      title: 'Como montar um repertório para a missa',
      description:
        'Organize as músicas por momento, combine os tons com a equipe e publique uma versão do repertório que todos possam conferir antes da missa.',
      intro:
        'Comece pela celebração, antes de escolher as músicas. Com a data, os momentos e a equipe definidos, fica mais fácil perceber o que falta ensaiar.',
      sections: [
        {
          title: 'Confirme o que a equipe vai preparar',
          text: 'Converse com a equipe de liturgia da comunidade sobre a celebração e os momentos que terão canto. Anote quem vai cantar e quais instrumentos estarão disponíveis. Se faltar alguém, escolha um arranjo que a formação presente consiga executar.',
        },
        {
          title: 'Monte uma sequência que dê para ensaiar',
          text: 'Para cada momento, registre o canto escolhido, o tom, quem inicia e como terminar. Se dois cantos estão em dúvida, experimente as entradas com o grupo e deixe só a escolha final na sequência que os músicos vão usar.',
        },
        {
          title: 'Teste o tom com as vozes',
          text: 'Peça a quem vai conduzir o canto que experimente o trecho mais agudo e o mais grave. Se a equipe mudar o tom, confirme a nova referência com os instrumentos antes de passar ao próximo momento.',
        },
        {
          title: 'Confira o repertório como músico',
          text: 'Leia a lista na ordem da celebração. Dá para saber quem começa cada canto e em qual tom? Depois da publicação, abra a versão que a equipe vai consultar. Se houver mudanças no ensaio, publique a revisão e avise o grupo.',
        },
      ],
      action:
        'Em Eventos, crie a missa e adicione as músicas nos momentos combinados. Salve o rascunho enquanto decide os tons. Quem tem permissão para publicar pode liberar a versão final para a equipe.',
    },
    rehearsal: {
      title: 'Como organizar o ensaio do ministério de música',
      description:
        'Planeje um ensaio de 45 minutos com tempo para acertar os tons, trabalhar os trechos difíceis e combinar entradas e finais antes da celebração.',
      intro:
        'Envie o repertório antes do encontro e peça que cada músico indique uma dúvida. Use essas respostas para escolher o que precisa do grupo inteiro. Este roteiro de 45 minutos pode ser adaptado ao tempo disponível.',
      sections: [
        {
          title: 'Primeiros 5 minutos · Prepare a equipe',
          text: 'Afine os instrumentos, abra a mesma revisão do repertório em todos os aparelhos e confira quem vai conduzir cada canto. Se alguém trouxe outra versão, resolva a diferença antes de começar.',
        },
        {
          title: '15 minutos · Resolva os trechos difíceis',
          text: 'Escolha duas passagens que geraram dúvidas. Comece um pouco antes da dificuldade, reduza o andamento e repita até que vozes e instrumentos entrem juntos. Depois volte ao andamento combinado.',
        },
        {
          title: '15 minutos · Ensaie as transições',
          text: 'Toque o final de um canto e prepare a entrada do seguinte. Combine o sinal de início, a nota de referência e o corte final. Se uma entrada ainda depende de uma explicação, repita sem falar para testar o sinal.',
        },
        {
          title: 'Últimos 10 minutos · Confira os combinados',
          text: 'Passe pelas entradas e finais na ordem da celebração. Reserve os últimos minutos para registrar alterações de tom e dividir as pendências. Cada pessoa deve sair sabendo o que praticar e qual versão consultar.',
        },
      ],
      action:
        'Abra o repertório publicado no modo músico. Use “Dar o tom” para ouvir a referência e “Próxima” para treinar as mudanças de canto. Se a equipe alterar o repertório, peça a quem publica que atualize a revisão.',
    },
    transpose: {
      title: 'Como transpor uma cifra para outro tom',
      description:
        'Aprenda a mudar o tom de uma cifra no violão, ajustar acordes com baixo invertido e conferir se a nova tonalidade fica confortável para cantar.',
      intro:
        'Transpor é deslocar todas as notas pela mesma distância. Se a voz se esforça nas notas altas, teste um tom mais baixo. Se as notas graves perdem força, experimente subir.',
      sections: [
        {
          title: 'Escolha a distância',
          text: 'Um semitom corresponde à distância entre duas casas vizinhas da mesma corda do violão. Para subir de Sol (G) para Lá (A), avance dois semitons. Para voltar de Lá a Sol, desça os mesmos dois semitons.',
        },
        {
          title: 'Mantenha o tipo de acorde',
          text: 'Ao subir dois semitons, um acorde de Mi menor (Em) vira Fá sustenido menor (F#m). A nota de base muda e o acorde continua menor. Preserve também as indicações de sétima ou de outras extensões.',
        },
        {
          title: 'Confira a nota depois da barra',
          text: 'Em um acorde com baixo indicado, desloque as duas notas. Ao subir D/F# dois semitons, o Ré vira Mi e o Fá sustenido vira Sol sustenido. O resultado é E/G#.',
        },
        {
          title: 'Teste com a voz e os instrumentos',
          text: 'Cante os trechos mais agudo e mais grave no novo tom. Antes de tocar com outras pessoas, confirme a tonalidade que deve soar. Se alguém usa capotraste, os desenhos no violão podem ser diferentes mesmo quando todos soam no mesmo tom.',
        },
      ],
      action:
        'Abra uma cifra na Biblioteca e escolha “Tom para leitura”. Confira os acordes atualizados. Esse ajuste é pessoal e preserva o tom do repertório da equipe.',
    },
  },
  about: {
    link: 'Conheça o Cecília',
    searchTitle: 'Cecília: cifras e repertório para a missa',
    previewAlt: 'Cecília — Cifras para a missa',
    title: 'O repertório da missa, no tom certo',
    intro:
      'Prepare a missa no computador e abra as cifras no celular. Escolha o tom de cada canto e compartilhe a ordem das músicas com todo o ministério.',
    desktopPreview:
      'Início do Cecília no computador com agenda do ministério e atalhos para as ferramentas',
    phonePreview: 'Início do Cecília no celular com o próximo ensaio e o botão para abrir o evento',
    previewCaption: 'Cecília na web com dados de demonstração.',
    demo: {
      title: 'Veja o Cecília em ação',
      label: 'Demonstração do Cecília',
      duration: '36 segundos · Sem áudio',
      read: 'Ler a descrição do vídeo',
      description:
        'No computador, o Início mostra o próximo ensaio e os atalhos da equipe. No celular, a tela Eventos reúne as datas das celebrações. No metrônomo, o botão +10 aumenta o andamento de 80 para 90 batidas por minuto. No modo músico, a mudança de Sol para Lá atualiza os diagramas dos acordes. A tela inicial passa do modo claro para o escuro com detalhes verdes. Para preparar a próxima missa, crie sua conta em appcecilia.com.br.',
    },
    galleryTitle: 'Do ensaio à celebração',
    screens: {
      events: {
        title: 'Organize a agenda',
        text: 'Confira os próximos ensaios e celebrações do ministério.',
        alt: 'Eventos do ministério na web com datas e horários de demonstração',
      },
      metronome: {
        title: 'Acerte o andamento',
        text: 'Marque o ritmo com toques e ensaie com o metrônomo.',
        alt: 'Metrônomo com ajuste de andamento e marcação das batidas',
      },
      stage: {
        title: 'Modo músico',
        text: 'Ajuste o tom e o tamanho da letra para tocar com conforto.',
        alt: 'Modo músico com controles de leitura e tom, com a música oculta nesta prévia',
      },
    },
    help: {
      jump: 'Ver tutoriais',
      title: 'Ajuda do Cecília',
      intro: 'Escolha uma tarefa para ver o passo a passo. Para praticar, entre na sua conta.',
      guides: [
        {
          title: 'Montar o primeiro repertório',
          steps: [
            'Em Eventos, toque em “Novo evento”. Para preparar uma missa, escolha “Missa”, preencha os dados e toque em “Criar evento”.',
            'No momento desejado, como Entrada, toque em “Adicionar música”. Use “Buscar no catálogo” e escolha a música.',
            'Repita para os outros momentos, confira a ordem e os tons e toque em “Salvar rascunho”.',
            'Quando estiver pronto, toque em “Publicar repertório” e confirme. A equipe verá a revisão publicada.',
          ],
          tip: 'Se você consegue editar, mas não publicar, peça a quem administra o ministério para conferir sua permissão de publicação.',
        },
        {
          title: 'Transpor uma cifra',
          steps: [
            'Na Biblioteca, abra uma música com cifra e confira o tom original.',
            'Procure “Tom para leitura”. Para subir um tom de Sol (G) para Lá (A), selecione A.',
            'Confira os acordes na cifra. Para desfazer a mudança, selecione o tom original.',
          ],
          tip: 'Esse ajuste muda só a sua leitura. O tom combinado no repertório da equipe continua o mesmo.',
        },
        {
          title: 'Convidar para o ministério',
          steps: [
            'Confira se está no ministério certo. Na tela Ministério, vá até “Convites” e escolha o papel que a pessoa terá.',
            'Toque em “Gerar convite” e depois em “Copiar mensagem”. Cole em uma conversa privada: o texto explica o convite e leva o link.',
            'Quem receber o link deve entrar na conta, conferir o nome do ministério e o papel e confirmar em “Entrar no ministério”.',
          ],
          tip: 'Copie o convite assim que gerar. O código não aparece de novo. Para mostrar só o repertório, use o link do repertório em vez de convidar a pessoa para a equipe.',
        },
        {
          title: 'Usar o modo músico',
          steps: [
            'Em Eventos, abra um evento com repertório publicado e toque em “Abrir modo músico”.',
            'Confira o tom e ajuste o tamanho da letra antes de começar a tocar.',
            'Para acompanhar a cifra sem usar as mãos, toque em “Rolar automaticamente”. Use “Pausar rolagem” para parar.',
            'Use “Próxima” para avançar na ordem do repertório e “Anterior” para voltar.',
          ],
          tip: 'Para ensaiar uma música avulsa, abra a cifra na Biblioteca e toque em “Abrir no modo músico”.',
        },
      ],
    },
    walkthrough: 'Ver como funciona',
    audience: 'Como você prepara a missa?',
    solo: 'Toco sozinho',
    soloText:
      'No seu espaço pessoal, monte uma playlist para ensaiar e ajuste o tom das cifras à sua voz. Você pode preparar a celebração sem criar um ministério.',
    team: 'Coordeno um ministério',
    teamText:
      'Convide a equipe e publique o repertório com a ordem e os tons combinados. Mudou alguma coisa no ensaio? Publique de novo para todos conferirem.',
    tune: 'Antes do ensaio, afine seu instrumento',
    tuneText:
      'Abra o afinador no navegador, sem criar conta. Para ouvir as notas, ele precisa de acesso ao microfone.',
    tryTuner: 'Experimentar o afinador',
    haveAccount: 'Já tenho conta',
    free: 'Hoje todos os recursos são gratuitos.',
    howTitle: 'Como funciona',
    how: [
      {
        title: 'Crie o evento',
        text: 'Missa, ensaio, retiro, novena ou casamento, com data e hora.',
      },
      {
        title: 'Escolha as músicas',
        text: 'Busque na Biblioteca pelo momento da missa e pelo tempo litúrgico, e defina o tom de cada uma.',
      },
      {
        title: 'Publique para o ministério',
        text: 'Todos veem o mesmo repertório, na mesma ordem, no celular ou no computador.',
      },
    ],
    questionsTitle: 'Perguntas frequentes',
    questions: [
      {
        question: 'Quanto custa?',
        answer:
          'Hoje todos os recursos são gratuitos e não há cobrança. Quem quiser pode ajudar com os custos por Pix, no Cecília pelo navegador.',
      },
      {
        question: 'Preciso de uma conta?',
        answer:
          'Sim. Com ela você abre a Biblioteca, monta repertórios e participa de ministérios.',
      },
      {
        question: 'Preciso coordenar um ministério?',
        answer:
          'Não. Toda conta tem um espaço pessoal, só seu. Você cria um ministério ou aceita um convite quando quiser.',
      },
      {
        question: 'Preciso instalar alguma coisa?',
        answer: 'Não. O Cecília abre no navegador do celular, do tablet e do computador.',
      },
    ],
    startTitle: 'Acesse o Cecília',
    accessOptions: 'Ver opções de acesso',
    browserHint: 'Use no celular, tablet ou computador pelo navegador, sem instalar nada.',
    browserAccess: 'Entrar pelo navegador',
    googlePlay: 'Google Play',
    googlePlaySoon: 'Em breve na Google Play.',
    androidApk: 'Baixar para Android (APK)',
    androidApkHint:
      'Ao abrir o arquivo, o Android pede para permitir a instalação por esta fonte. O app instalado assim não se atualiza sozinho: volte aqui para baixar a versão nova.',
    appStore: 'App Store',
  },
  onboarding: {
    label: 'Conheça o Cecília',
    skip: 'Pular',
    next: 'Próximo',
    back: 'Voltar',
    progress: (current: number, total: number) => `Passo ${current} de ${total}`,
    welcome: {
      title: 'Boas-vindas ao app do seu ministério de música',
      text: 'Repertório, cifras no tom certo e tudo para tocar e cantar, do ensaio ao altar.',
      start: 'Conhecer o app',
      haveAccount: 'Já tenho conta · Entrar',
    },
    steps: {
      setlists: {
        eyebrow: 'Eventos e repertório',
        title: 'O repertório de cada celebração',
        text: 'A coordenação monta pelos momentos da missa e publica. O ministério todo recebe o aviso e vê na hora.',
        features: {
          a: 'Agenda e calendário litúrgico',
          b: 'Momentos da missa',
          c: 'PDF e PowerPoint',
        },
      },
      library: {
        eyebrow: 'Biblioteca',
        title: 'Todas as cifras num só lugar',
        text: 'Busque pelo título ou pelo artista e escolha ver músicas, artistas ou tudo junto. Filtre pelo momento da missa e pelo tempo litúrgico.',
        features: { a: 'Músicas e artistas', b: 'Momentos e tempos', c: 'Contribuir com cifra' },
      },
      playlists: {
        eyebrow: 'Playlists',
        title: 'As suas listas para ensaiar',
        text: 'Junte músicas da Biblioteca com o seu tom e o seu capotraste. Toque no modo músico, baixe para usar sem internet e, se você coordena, transforme em evento.',
        features: { a: 'Listas pessoais', b: 'Sem internet', c: 'Vira evento' },
      },
      chords: {
        eyebrow: 'Cifras',
        title: 'A cifra no seu tom',
        text: 'Mude o tom, escolha o capotraste e veja o desenho de cada acorde. Só a sua leitura muda.',
        features: { a: 'Tom para leitura', b: 'Capotraste', c: 'Desenho dos acordes' },
      },
      stage: {
        eyebrow: 'Na hora de tocar',
        title: 'Do ensaio ao altar',
        text: 'Letra grande, rolagem automática e a tela sempre acesa. Ajuste o capotraste ali mesmo, dê o tom para entrar à capela e ache o tom para a sua voz. Com o repertório baixado, toque sem internet.',
        features: { a: 'Modo músico', b: 'Dar o tom', c: 'Sem internet' },
      },
      warmup: {
        eyebrow: 'Treino vocal',
        title: 'Voz aquecida e em evolução',
        text: 'Aqueça com a nota tocada para acompanhar e evolua por trilhas de extensão, afinação e sustentação. O app ouve a sua voz, sem gravar, e diz se a nota está no lugar.',
        features: { a: 'Aquecimento guiado', b: 'Trilhas para evoluir', c: 'Retorno pela voz' },
      },
      /** Afinador e metrônomo; sem o afinador (desligado na web por configuração), só o metrônomo. */
      instrument: {
        eyebrow: 'Afinador e metrônomo',
        title: 'Instrumento afinado, tempo certo',
        text: 'O afinador ouve pelo microfone, sem gravar nem enviar nada, e o metrônomo marca o andamento e o acento do compasso. Os dois funcionam sem internet.',
        features: { a: 'Afinador', b: 'Metrônomo', c: 'Sem internet' },
      },
      metronome: {
        eyebrow: 'Metrônomo',
        title: 'O tempo certo da música',
        text: 'O metrônomo marca o andamento e o acento do compasso. Dá para achar o andamento tocando no ritmo, e funciona sem internet.',
        features: { a: 'Andamento', b: 'Marcar com toques', c: 'Sem internet' },
      },
    },
    start: {
      eyebrow: 'Para começar',
      title: 'Como você quer usar o Cecília?',
      text: 'Dá para mudar depois: um ministério novo ou um convite entram pelo Perfil.',
      label: 'Como começar',
      choices: {
        invite: {
          title: 'Tenho um convite',
          text: 'Entre com o link ou o código que a coordenação enviou',
          action: 'Criar conta e usar o convite',
        },
        create: {
          title: 'Criar um ministério',
          text: 'Para quem coordena: convide músicos e cantores',
          action: 'Criar conta e o ministério',
        },
        explore: {
          title: 'Explorar sozinho',
          text: 'Meu espaço: cifras e playlists só para você',
          action: 'Criar conta e explorar',
        },
      },
    },
  },
  /** Treino vocal: aquecimento (rotinas), trilhas para evoluir, exercícios livres e a sugestão. */
  warmup: {
    title: 'Treino vocal',
    eyebrow: 'Para quem canta',
    intro: 'Sem esforço nem dor: se incomodar, pare e descanse a voz.',
    routinesTitle: 'Aquecer e descansar',
    tracksTitle: 'Evoluir a voz',
    tracksIntro: 'Treinos curtos por habilidade, com a voz já aquecida. Bastam alguns por semana.',
    exercisesTitle: 'Exercícios livres',
    minutes: (minutes: number) => `${minutes} min`,
    routines: {
      'before-event': { title: 'Antes do evento', text: 'Respiração, lábios, sirene e escalas' },
      quick: { title: 'Rápido', text: 'Quando falta pouco tempo' },
      full: { title: 'Completo', text: 'Para ensaios e dias sem pressa' },
      'cool-down': { title: 'Desaquecer', text: 'Depois de cantar, para soltar a voz' },
    },
    exercises: {
      breathing: {
        title: 'Respiração',
        short: 'Inspirar, segurar e soltar',
        instruction: 'Inspire pelo nariz em 4 tempos, segure 4 e solte o ar em “sss” por 8.',
      },
      relaxation: {
        title: 'Relaxamento',
        short: 'Pescoço, ombros e mandíbula',
        instruction:
          'Gire os ombros para trás, incline a cabeça devagar para cada lado e solte a mandíbula.',
      },
      'lip-trill': {
        title: 'Vibração de lábios',
        short: 'Lábios em “brrr” nas notas',
        instruction:
          'Lábios soltos e ar contínuo: faça “brrr” seguindo as notas. O tom sobe meio tom por vez e depois desce.',
      },
      siren: {
        title: 'Sirene',
        short: 'Do grave ao agudo, leve',
        instruction: 'Com “uuu”, deslize do grave ao agudo e volte, sem forçar no alto.',
      },
      scales: {
        title: 'Escalas',
        short: 'Cinco notas, subindo e voltando',
        instruction:
          'Cante “má, mé, mi, mó, mu” em cinco notas e volte. O tom sobe meio tom por vez e depois desce.',
      },
      articulation: {
        title: 'Articulação',
        short: 'Trava-línguas cantado',
        instruction:
          'Cante “o rato roeu a roupa do rei de Roma” nas notas, articulando cada sílaba.',
      },
      'light-high': {
        title: 'Agudo leve',
        short: 'Do grave à oitava com “nei”',
        instruction:
          'Cante “nei” bem leve, com volume de conversa. Se o som apertar, diminua ou pule.',
      },
      'low-descent': {
        title: 'Descida ao grave',
        short: 'Notas graves sem empurrar',
        instruction:
          'Desça com “uu” relaxado, sem empurrar o ar nem baixar o queixo. Se a nota sumir, pare nela.',
      },
      'find-note': {
        title: 'Ache a nota',
        short: 'Entrar direto no tom',
        instruction:
          'Ouça a nota inteira, imagine o som e só então cante “uu”, sem escorregar até ela.',
      },
      steps: {
        title: 'Degraus',
        short: 'Voltar sempre à primeira nota',
        instruction:
          'Cante “lá” saindo da primeira nota e voltando a ela, com o mesmo tom em cada volta.',
      },
      thirds: {
        title: 'Terças',
        short: 'Pular uma nota da escala',
        instruction:
          'Cante “lá” pulando uma nota por vez. É a distância mais comum na segunda voz.',
      },
      echo: {
        title: 'Eco sem apoio',
        short: 'Cantar sem o som e conferir',
        instruction: 'Ouça, cante sem o som e confira quando ele voltar.',
      },
      leaps: {
        title: 'Saltos',
        short: 'Da terça à oitava',
        instruction: 'Imagine a nota de cima antes de saltar. Chegue leve, sem escorregar.',
      },
      'straight-tone': {
        title: 'Som reto',
        short: 'Uma nota firme, sem ondular',
        instruction:
          'Segure “ô” com a mesma altura e o mesmo volume do começo ao fim, como uma linha.',
      },
      swell: {
        title: 'Crescer e diminuir',
        short: 'Volume que cresce e volta',
        instruction: 'Comece baixo, cresça até a metade e diminua, sem mudar a altura da nota.',
      },
      'long-tone': {
        title: 'Nota longa',
        short: 'Fôlego para a frase inteira',
        instruction:
          'Solte o ar aos poucos e segure até o fim. Se faltar ar, pare antes de apertar.',
      },
      'slow-wave': {
        title: 'Onda lenta',
        short: 'Duas notas vizinhas, ligadas',
        instruction: 'Alterne as duas notas vizinhas sem parar o som, com queixo e pescoço soltos.',
      },
      'rising-wave': {
        title: 'Onda que acelera',
        short: 'Da onda lenta ao vibrato',
        instruction:
          'A onda começa lenta e acelera. Deixe a voz balançar sozinha na última nota, sem sacudir a mandíbula.',
      },
      'free-vibrato': {
        title: 'Reto e solto',
        short: 'Do som reto ao vibrato',
        instruction:
          'Comece reto e, na metade, relaxe para o vibrato aparecer. Se não vier hoje, tudo bem: não force.',
      },
      'head-descent': {
        title: 'Descida suave',
        short: 'Do agudo ao grave, sem quebra',
        instruction: 'Comece leve no alto e traga a mesma leveza até embaixo.',
      },
      passage: {
        title: 'Passagem',
        short: 'Uma oitava, nota por nota',
        instruction: 'Suba e desça com “gu”. Perto da quebra, diminua o volume em vez de empurrar.',
      },
      recitation: {
        title: 'Nota de recitação',
        short: 'Texto em uma nota só',
        instruction:
          'Fale um verso curto cantando em uma nota só, com clareza, e termine com as duas últimas notas.',
      },
      'long-recitation': {
        title: 'Recitação longa',
        short: 'Verso inteiro em um fôlego',
        instruction:
          'Diga um verso mais longo na mesma nota e guarde ar para o final. Respire na pontuação.',
      },
      melisma: {
        title: 'Melisma',
        short: 'Várias notas em uma sílaba',
        instruction: 'Cante todas as notas em um “a” só, leves e separadas, sem repetir a vogal.',
      },
      release: {
        title: 'Soltar a voz',
        short: 'Descidas leves e relaxadas',
        instruction: 'Desça com “uu” quase suspirado, cada vez mais leve.',
      },
    },
    /** As trilhas para evoluir: o que cada uma treina, os níveis e o que muda depois do treino. */
    tracks: {
      range: {
        title: 'Extensão',
        text: 'Graves e agudos com conforto',
        goal: 'Alcançar notas novas aos poucos. O exercício avança meio tom por nível, só depois de treinos confortáveis.',
      },
      tuning: {
        title: 'Afinação',
        text: 'Achar e manter a nota',
        goal: 'Entrar no tom certo, acertar os saltos e cantar sem apoio.',
      },
      steady: {
        title: 'Sustentação',
        text: 'Nota firme até o fim da frase',
        goal: 'Segurar a nota com altura e volume iguais. O som reto ajuda a misturar as vozes no coral.',
      },
      vibrato: {
        title: 'Vibrato',
        text: 'Da nota reta à onda solta',
        goal: 'Sentir a voz ondular sem tensão. O vibrato vem com o tempo; não tenha pressa.',
      },
      registers: {
        title: 'Passagem',
        text: 'Sem quebra entre grave e agudo',
        goal: 'Ligar a voz de peito à voz de cabeça com suavidade.',
      },
      psalm: {
        title: 'Salmo',
        text: 'Recitar com clareza e fôlego',
        goal: 'Cantar o texto em uma nota só, com boa dicção, e terminar a frase com calma.',
      },
    },
    track: {
      level: 'Nível',
      levelName: (level: number) => `Nível ${level}`,
      levelOf: (level: number, total: number) => `Nível ${level} de ${total}`,
      rangeHint: 'Os próximos níveis abrem com treinos confortáveis.',
      progress: (done: number, needed: number) =>
        `${done} de ${needed} treinos confortáveis neste nível`,
      warmFirst: 'Aqueça a voz antes. O tempo só começa quando você tocar em “Começar”.',
      exercises: 'Exercícios deste nível',
      train: (minutes: string) => `Treinar por ${minutes}`,
      doneTitle: 'Treino feito',
      question: 'Como a voz ficou?',
      feelings: { comfortable: 'Confortável', hard: 'Puxado', discomfort: 'Incomodou' },
      outcomes: {
        counted: 'Treino contado. Volte outro dia para o próximo.',
        'level-up': 'Você passou de nível.',
        'top-level': 'Você está no último nível. Continue para manter a voz em forma.',
        'already-today': 'O treino de hoje já contou. A voz também evolui no descanso.',
        'too-short': 'Este treino foi curto e não contou para o nível.',
        kept: 'Tudo bem. Fique neste nível até ficar confortável.',
        eased:
          'Descanse a voz hoje. O próximo treino volta a um nível mais leve. Se a dor ou a rouquidão continuar, procure um fonoaudiólogo ou um médico.',
      },
      back: 'Voltar às trilhas',
    },
    /** Minha extensão: medir com o microfone ou informar as notas, para os exercícios caberem. */
    span: {
      title: 'Minha extensão',
      intro:
        'Da nota mais grave à mais aguda que saem com conforto. Com ela, os exercícios cabem na sua voz.',
      cardEmpty: 'Descubra em um minuto',
      value: (lowest: string, highest: string) => `${lowest} a ${highest}`,
      yours: 'Sua extensão',
      voiceTypes: {
        bass: 'baixo',
        baritone: 'barítono',
        tenor: 'tenor',
        contralto: 'contralto',
        'mezzo-soprano': 'mezzo-soprano',
        soprano: 'soprano',
      },
      /** Um tipo de voz ou os dois entre os quais ela fica; a ressalva nunca sai. */
      voiceTypeHint: (types: readonly string[]) => {
        const region =
          types.length > 1
            ? `fica entre ${types.map((type) => `a de ${type}`).join(' e ')}`
            : `lembra a de ${types.join('')}`;
        return `Sua região ${region}. É só uma dica: o timbre e as notas em que a voz fica mais à vontade também contam.`;
      },
      change: 'Mudar a extensão',
      measure: 'Medir com o microfone',
      measureHint:
        'Faça com a voz aquecida. O som é analisado no aparelho e nunca é gravado nem enviado.',
      steps: { lowest: 'Parte 1 de 2: o grave', highest: 'Parte 2 de 2: o agudo' },
      instructions: {
        lowest: 'Cante “uu” e desça devagar. Segure cada nota um instante e pare antes de forçar.',
        highest:
          'Agora suba devagar com “uu”, leve. Segure cada nota um instante e pare antes de apertar.',
      },
      now: 'Agora',
      quiet: 'Cante e segure uma nota',
      soFar: { lowest: 'Mais grave até agora', highest: 'Mais aguda até agora' },
      none: 'Nenhuma ainda',
      confirm: { lowest: 'Esta é a mais grave', highest: 'Esta é a mais aguda' },
      redo: 'Refazer esta parte',
      measured: (lowest: string, highest: string) =>
        `Medimos ${lowest} a ${highest}. Ainda falta guardar: confira as notas e toque em “Usar esta extensão”.`,
      measuredNarrow: (lowest: string, highest: string) =>
        `Medimos ${lowest} a ${highest}, mas ainda não dá para usar.`,
      measureAgain: 'Medir de novo',
      cancel: 'Parar de medir',
      denied: 'Para medir, permita o uso do microfone. Você também pode informar as notas abaixo.',
      byHand: 'Ajustar à mão',
      byHandHint: 'Confira a medida ou informe as notas com um piano ou o afinador.',
      lowest: 'Nota mais grave',
      highest: 'Nota mais aguda',
      checks: {
        inverted: 'A nota mais aguda precisa ficar acima da mais grave.',
        narrow:
          'Os exercícios precisam de ao menos uma oitava. Meça de novo com a voz aquecida ou use grave, média ou aguda por enquanto.',
      },
      save: 'Usar esta extensão',
      saved: 'Pronto. Os exercícios agora cabem na sua voz.',
      restartsTrack: 'A trilha de extensão recomeça do nível 1, a partir da nova medida.',
      remove: 'Voltar para grave, média ou aguda',
      removed: 'Extensão apagada deste aparelho.',
    },
    voice: 'Sua voz',
    voices: { low: 'Grave', medium: 'Média', high: 'Aguda' },
    voiceStarts: { low: 'Começa em Dó 3', medium: 'Começa em Sol 3', high: 'Começa em Dó 4' },
    tempo: 'Andamento',
    tempos: { slow: 'Lento', normal: 'Normal', fast: 'Rápido' },
    /** O que se canta em cada exercício; vazio nos que não usam a voz. */
    syllables: {
      breathing: '',
      relaxation: '',
      'lip-trill': 'brrr',
      siren: 'uuu',
      scales: 'má, mé, mi, mó, mu',
      articulation: 'o rato roeu a roupa do rei de Roma',
      'light-high': 'nei',
      'low-descent': 'uu',
      'find-note': 'uu',
      steps: 'lá',
      thirds: 'lá',
      echo: 'lá',
      leaps: 'lá',
      'straight-tone': 'ô',
      swell: 'a',
      'long-tone': 'ô',
      'slow-wave': 'ô',
      'rising-wave': 'ô',
      'free-vibrato': 'a',
      'head-descent': 'u',
      passage: 'gu',
      recitation: 'um verso que você conheça',
      'long-recitation': 'um verso que você conheça',
      melisma: 'a',
      release: 'uu',
    },
    guideHint: 'Ouça o exemplo e cante quando ele se repetir.',
    /** O microfone nos exercícios: o app ouve a voz na vez de cantar e diz o que mediu. */
    ear: {
      turnOn: 'Usar o microfone',
      turnOnHint:
        'O app ouve você cantar e diz se a nota está no lugar. O som é analisado no aparelho e nunca é gravado nem enviado.',
      starting: 'Abrindo o microfone…',
      listening: 'Microfone ligado. Na sua vez, cante sem o som.',
      turnOff: 'Desligar o microfone',
      /** O microfone negado não impede o exercício; as demais falhas são as do afinador. */
      denied: 'Para ouvir sua voz, permita o uso do microfone. O exercício funciona sem ele.',
      places: {
        'far-below': 'Bem abaixo',
        below: 'Um pouco abaixo',
        in: 'No lugar',
        above: 'Um pouco acima',
        'far-above': 'Bem acima',
      },
      notes: (inPlace: number, heard: number) =>
        `${inPlace} de ${heard} ${heard === 1 ? 'nota' : 'notas'} no lugar`,
      octaves: { below: ', uma oitava abaixo do som', above: ', uma oitava acima do som' },
      drifts: {
        'far-below': 'bem abaixo',
        below: 'um pouco abaixo',
        above: 'um pouco acima',
        'far-above': 'bem acima',
      },
      /** `out` notas fora do lugar, de `heard` ouvidas. */
      tendency: (drift: string, out: number, heard: number) => {
        if (heard === 1) return ` Ela ficou ${drift}.`;
        if (out === heard) return ` Elas ficaram ${drift}.`;
        return out === 1 ? ` A outra ficou ${drift}.` : ` As outras ficaram ${drift}.`;
      },
      partial: ' As notas rápidas não entram na conta.',
      heldDrift: (drift: string) => ` A nota ficou ${drift} da pedida.`,
      waved: (extent: string) =>
        `A nota ondulou ${extent} cents para cada lado. Aqui, tente deixá-la reta.`,
      unheard: 'Não ouvi bem. Chegue perto do aparelho ou procure um lugar silencioso.',
      steadiness: {
        firm: (cents: string) => `Nota firme: variou ${cents} cents.`,
        almost: (cents: string) => `Quase firme: variou ${cents} cents.`,
        wavering: (cents: string) => `A nota balançou: variou ${cents} cents.`,
      },
      vibrato: (rate: string, extent: string) =>
        `Vibrato de ${rate} ondas por segundo, com ${extent} cents para cada lado.`,
      paces: {
        slow: ' Mais lento que o comum.',
        usual: ' Está na faixa comum.',
        fast: ' Mais rápido que o comum: relaxe.',
      },
      noVibrato: 'Ainda sem uma onda regular. Tudo bem: não force.',
      decimal: (value: number) => value.toFixed(1).replace('.', ','),
    },
    cues: {
      listen: 'Ouça',
      ready: 'Prepare-se',
      sing: 'Cante',
      check: 'Confira',
      rest: 'Respire',
    },
    breaths: {
      in: 'Inspire',
      hold: 'Segure',
      out: 'Solte em “sss”',
      free: 'Respire à vontade',
    },
    noVoice: 'Este exercício não usa a voz.',
    step: (current: number, total: number) => `Passo ${current} de ${total}`,
    timeLeft: 'Tempo que falta',
    listen: 'Ouvir as notas',
    listenShort: 'Ouvir',
    pause: 'Pausar',
    resume: 'Continuar',
    skip: 'Pular',
    exit: 'Sair do aquecimento',
    start: 'Começar',
    doneTitle: 'Voz aquecida',
    exerciseDoneTitle: 'Exercício feito',
    coolDownDoneTitle: 'Voz descansada',
    coolDownDoneTip: 'Beba água e fale pouco nos próximos minutos.',
    doneSummary: (minutes: number, exercises: number) =>
      `${minutes === 0 ? 'Menos de 1 min' : `${minutes} min`} · ${exercises === 1 ? '1 exercício' : `${exercises} exercícios`}`,
    doneTip: 'Beba água e poupe a voz até cantar.',
    /** O fim de quem pulou mais da metade: não se diz que a voz aqueceu nem descansou. */
    shortTitle: 'Você pulou a maior parte',
    shortTip: 'A voz ainda não aqueceu. Se puder, faça a rotina Rápido antes de cantar.',
    coolDownShortTip: 'Beba água e fale pouco nos próximos minutos.',
    exerciseShortTip: 'Faça o exercício de novo quando quiser.',
    moreExercises: 'Mais exercícios',
    openEvent: 'Abrir o evento',
    suggestion: {
      label: 'Sugestão de aquecimento',
      startsIn: (minutes: number) => `Começa em ${minutes} min`,
      title: (event: string) => `Aqueça a voz para ${event}`,
      routine: (minutes: number) => `${minutes} min · respiração, lábios, sirene e escalas`,
      start: 'Começar aquecimento',
      dismiss: 'Agora não',
    },
    suggestToggle: 'Sugerir antes dos eventos',
    suggestToggleNote: 'Uma hora antes de cada evento do ministério, até ele começar.',
  },
  /** Listas prontas de momentos (BR73, BR74). */
  momentTemplates: {
    title: 'Templates de momentos',
    intro:
      'Listas de momentos para começar o repertório de um retiro, de um casamento ou de um ensaio. Só você vê os seus, até os compartilhar com todos.',
    loading: 'Carregando os templates',
    listLabel: 'Seus templates',
    emptyTitle: 'Nenhum template ainda',
    emptyMessage:
      'Crie um aqui ou, no repertório de um retiro ou casamento, use "Salvar momentos como template".',
    newTemplate: 'Novo template',
    editTitle: 'Editar template',
    notFoundTitle: 'Template não encontrado',
    notFoundMessage: 'Ele pode ter sido excluído.',
    backToList: 'Ver os templates',
    momentCount: (count: number) => (count === 1 ? '1 momento' : `${count} momentos`),
    edit: (name: string) => `Editar ${name}`,
    copy: (name: string) => `Copiar ${name}`,
    copyName: (name: string) => `Cópia de ${name}`,
    remove: (name: string) => `Excluir ${name}`,
    confirmRemove: 'Excluir template',
    removeQuestion: (name: string) =>
      `Excluir "${name}"? Os eventos que já o usaram continuam como estão.`,
    /** Acrescentado à pergunta quando há cópia enviada ou aprovada. */
    removeShared: 'Ele também sai da análise e da lista de todos.',
    typeLabel: 'Tipo de evento',
    typeHint: 'O tipo não muda depois de criado. O de missa serve para ensaios.',
    nameLabel: 'Nome do template',
    namePlaceholder: 'Ex.: Retiro de um dia',
    descriptionLabel: 'Descrição (opcional)',
    moments: 'Momentos',
    noMoments: 'Adicione o primeiro momento.',
    momentLimit: 'Um template tem no máximo 40 momentos.',
    create: 'Criar template',
    save: 'Salvar template',
    saving: 'Salvando o template',
    /** No repertório do evento. */
    start: 'Começar com um template',
    startHint: 'Os momentos são copiados. Depois, você adiciona, renomeia ou remove o que quiser.',
    none: 'Você ainda não tem templates.',
    chooseMoments: 'Marque os momentos da missa. Eles seguem a ordem do rito.',
    noneForType: (type: string) => `Você ainda não tem template de ${type}.`,
    /** De quem são os templates oferecidos no repertório (BR78). */
    source: 'Quais templates mostrar',
    sources: { own: 'Meus', public: 'De todos' },
    publicListLabel: 'Templates de todos',
    nonePublic: 'Ainda não há template disponível para todos.',
    nonePublicForType: (type: string) => `Ainda não há template de ${type} disponível para todos.`,
    typeFilter: 'Filtrar por tipo',
    sharing: {
      status: {
        private: 'Só para você',
        pending: 'Em análise',
        rejected: 'Recusado',
        'taken-down': 'Retirado pela moderação',
        published: 'Disponível para todos',
        'published-pending': 'Disponível para todos · atualização em análise',
        'published-rejected': 'Disponível para todos · atualização recusada',
      },
      reason: (reason: string) => `Motivo: ${reason}`,
      share: 'Compartilhar com todos',
      update: 'Enviar atualização',
      cancel: 'Cancelar envio',
      stop: 'Parar de compartilhar',
      /** O rótulo lido pelo leitor de tela, para saber de qual template é o botão. */
      named: (action: string, name: string) => `${action}: ${name}`,
      shareExplanation:
        'Uma cópia vai para a moderação. Aprovada, qualquer pessoa no Cecília pode usá-la, sem ver o seu nome. Mudar o template depois não muda a cópia.',
      updateExplanation:
        'O template como está agora vai para a moderação. Até ela aprovar, todos continuam com a versão anterior.',
      peopleWarning:
        'Antes de enviar, confira se não há nomes de pessoas, como os dos noivos, no nome, na descrição e nos momentos.',
      send: 'Enviar para análise',
      stopQuestion: (name: string) =>
        `Parar de compartilhar "${name}"? Ele sai agora da lista de todos. Os eventos que já o usaram continuam como estão, e o template continua com você.`,
    },
    use: 'Usar template',
    useNamed: (name: string) => `Usar template ${name}`,
    saveFromSetlist: 'Salvar momentos como template',
    saveFromSetlistHint: 'Só os nomes dos momentos são guardados, sem as músicas.',
    savedFromSetlist: 'Template salvo. Ele está em "Templates de momentos", no Perfil.',
    /** Recusas do servidor, pelo código da resposta. */
    refusals: {
      'invalid-template-name': 'O nome do template precisa ter de 1 a 60 letras.',
      'invalid-template-description': 'A descrição pode ter até 200 letras.',
      'invalid-template-moments': 'Um template tem de 1 a 40 momentos, cada um com nome.',
      'duplicate-template-moment': 'Dois momentos não podem ter o mesmo nome.',
      'template-limit': 'Você chegou ao limite de 50 templates. Exclua um para criar outro.',
      'template-in-review': 'Este template já está em análise.',
      'template-already-shared': 'A versão disponível para todos já é igual a esta.',
      'template-review-limit':
        'Você já tem 5 templates em análise. Espere a moderação ou cancele um envio.',
      'template-not-in-review': 'Este envio não está mais em análise. Abra a lista de novo.',
      'template-not-shared': 'Este template não está mais disponível para todos.',
      'stale-template': 'O template mudou em outro aparelho. Volte à lista e abra-o de novo.',
    } as Readonly<Record<string, string>>,
  },
  playlists: {
    title: 'Playlists',
    intro:
      'Listas de músicas da Biblioteca para ensaiar, tocar ou levar para um evento. Só você as vê.',
    loading: 'Carregando as playlists',
    listLabel: 'Suas playlists',
    nameLabel: 'Nome da playlist',
    namePlaceholder: 'Ex.: Ensaio de sábado',
    create: 'Criar playlist',
    newPlaylist: 'Nova playlist',
    playNamed: (name: string) => `Tocar ${name}`,
    creating: 'Criando a playlist',
    emptyTitle: 'Nenhuma playlist ainda',
    emptyMessage: 'Crie uma playlist e adicione músicas da Biblioteca.',
    songCount: (count: number) => (count === 1 ? '1 música' : `${count} músicas`),
    keyOf: (key: string) => `Tom ${key}`,
    back: 'Voltar às playlists',
    rename: 'Renomear',
    newNameLabel: 'Novo nome da playlist',
    saveName: 'Salvar nome',
    cancel: 'Cancelar',
    delete: 'Excluir playlist',
    deleteQuestion: (name: string) =>
      `Excluir a playlist "${name}"? As músicas continuam na Biblioteca.`,
    confirmDelete: 'Excluir',
    play: 'Abrir no modo músico',
    playFrom: (title: string) => `Tocar a partir de ${title}`,
    createEvent: 'Criar evento com esta playlist',
    songsHeading: 'Músicas',
    songsLabel: 'Músicas da playlist',
    noSongs: 'Esta playlist está vazia. Busque uma música abaixo para adicionar.',
    moveUp: (title: string) => `Subir ${title}`,
    moveDown: (title: string) => `Descer ${title}`,
    removeSong: (title: string) => `Tirar ${title} da playlist`,
    addHeading: 'Adicionar músicas',
    addHint: 'Busque na Biblioteca. A música vai para o fim da lista.',
    searchLabel: 'Buscar na Biblioteca',
    searching: 'Buscando',
    nothingFound: 'Nenhuma música encontrada.',
    add: 'Adicionar',
    addSong: (title: string) => `Adicionar ${title}`,
    download: 'Baixar playlist',
    downloadSimulated: 'Baixar playlist (simulado)',
    progress: 'Baixando playlist',
    addedSong: (title: string) => `"${title}" entrou na playlist.`,
    alreadyIn: 'Já está na playlist',
    limit: 'Uma playlist tem no máximo 200 músicas.',
    /** Nas telas da música e das playlists. */
    addToPlaylist: 'Adicionar à playlist',
    addToPlaylistTitle: 'Adicionar a uma playlist',
    chooseOrCreate: 'Escolha uma playlist ou crie uma nova.',
    noPlaylistsYet: 'Você ainda não tem playlists.',
    addedTo: (name: string) => `Adicionada a "${name}".`,
    createAndAdd: 'Criar e adicionar',
    stale: 'A playlist mudou em outro aparelho. Atualizamos a tela; repita a alteração.',
    /** Recusas do servidor, pelo código da resposta. */
    refusals: {
      'invalid-playlist-name': 'O nome da playlist precisa ter de 1 a 80 caracteres.',
      'playlist-limit': 'Você chegou ao limite de 50 playlists. Exclua uma para criar outra.',
      'duplicate-song': 'A mesma música não pode aparecer duas vezes na playlist.',
      'too-many-songs': 'Uma playlist tem no máximo 200 músicas.',
      'song-unavailable': 'Esta música não está mais disponível na Biblioteca.',
    } as Readonly<Record<string, string>>,
    musician: {
      opening: 'Abrindo a playlist',
      emptyTitle: 'Playlist vazia',
      emptyMessage: 'Adicione músicas à playlist para tocá-las no modo músico.',
      notFoundTitle: 'Playlist não encontrada',
      notFoundMessage: 'Ela pode ter sido excluída.',
      downloadFirst: 'Baixe a playlist antes de ficar sem conexão para tocar offline.',
      back: 'Voltar à playlist',
      items: 'Músicas da playlist',
      update: 'Atualizar a cópia',
      playlistTag: 'Playlist',
    },
    /** Usar a playlist no repertório de um evento de lista livre (BR34). */
    useInEvent: {
      action: 'Usar uma playlist',
      hint: 'As músicas entram na ordem da playlist, no tom original. Depois disso, a playlist e o evento seguem separados.',
      loading: 'Carregando as playlists',
      none: 'Você ainda não tem playlists com músicas.',
      copying: 'Copiando a playlist',
    },
    /** Criar o evento já com a playlist, a partir da própria playlist. */
    eventForm: {
      fromPlaylist: (name: string) => `Playlist: ${name}`,
      hint: 'As músicas da playlist serão copiadas para o repertório, na ordem e no tom original.',
      typeNotice:
        'Missa, retiro e casamento pedem momentos: use ensaio, louvor e adoração ou resenha/fraternidade.',
      copyFailed:
        'O evento foi criado, mas não foi possível copiar a playlist. Use "Usar uma playlist" no repertório.',
    },
  },
  /** Convidar alguém a tocar num evento, por link, sem entrar no ministério (BR62). */
  eventInvite: {
    share: 'Compartilhar evento',
    /** Nome do botão no cartão, que mostra só o ícone. */
    shareNamed: (title: string) => `Compartilhar evento ${title}`,
    intro:
      'Convide pessoas para tocar neste evento. Quem aceitar vê o evento e o repertório publicado e abre o modo músico, sem alterar nada nem entrar no ministério.',
    creating: 'Gerando o convite…',
    linkLabel: 'Link do convite',
    copyLink: 'Copiar link do convite',
    shareLink: 'Enviar convite',
    /** Vai junto do link. `location` vem vazio quando o evento não tem local. */
    message: ({ title, when, location }: { title: string; when: string; location: string }) =>
      `Convido você para tocar em “${title}”.\n${when}${location && `\nLocal: ${location}`}\n\nAbra o link para ver o convite. Para aceitar, entre ou crie uma conta. Depois, as músicas do evento ficam no Cecília, app de repertórios e cifras.`,
    note: 'Quem tiver o link pode aceitar, até o evento ser finalizado. Envie só a quem você quer convidar.',
    newLink: 'Gerar novo link',
    stop: 'Desativar os links',
    stopNote: 'Os links já enviados deixam de abrir. Quem já aceitou continua no evento.',
    guests: 'Quem aceitou',
    noGuests: 'Ninguém aceitou ainda.',
    remove: 'Tirar',
    removeNamed: (name: string) => `Tirar ${name} do evento`,
    /** O convite recebido. */
    received: 'Convite para tocar',
    opening: 'Abrindo o convite…',
    invitedBy: (host: string) => `${host} convidou você para tocar em:`,
    whatYouGet:
      'Ao aceitar, você vê as músicas do evento e abre o modo músico, sem alterar nada. Você não entra no ministério.',
    needsAccount: 'Para aceitar, entre ou crie uma conta. O convite continua aqui.',
    accept: 'Aceitar convite',
    accepting: 'Aceitando…',
    notNow: 'Agora não',
    signIn: 'Entrar para aceitar',
    signUp: 'Criar conta',
    retry: 'Tentar novamente',
    invalidLink: 'Este link de convite está incompleto. Peça um novo a quem o enviou.',
    /** Os eventos em que a pessoa é convidada. */
    asGuest: 'Como convidado',
    hostedBy: (host: string) => `A convite de ${host}`,
    guestNotice: 'Você toca neste evento como convidado: vê o repertório publicado, sem alterar.',
    leave: 'Sair do evento',
    leaveQuestion:
      'O evento sai da sua agenda e você deixa de ver o repertório. Para voltar, abra o convite de novo.',
    confirmLeave: 'Sair',
    refusals: {
      'event-invitation-not-found':
        'Este convite não abre mais. Peça um novo link a quem o enviou.',
      'event-over': 'Este evento já terminou e não recebe mais convidados.',
      'event-cancelled': 'Este evento foi cancelado e não recebe mais convidados.',
      'guest-removed': 'Este convite é de antes da sua saída do evento. Peça um novo link.',
    } as Readonly<Record<string, string>>,
  },
  /** Os destinos de todo link: evento, repertório, música e convite do ministério. */
  shareDestinations: {
    copyMessage: 'Copiar mensagem',
    copiedMessage: 'Mensagem copiada.',
    copiedLink: 'Link copiado.',
    copyFailed: 'Selecione o link para copiá-lo.',
    whatsApp: 'WhatsApp',
    telegram: 'Telegram',
    instagram: 'Copiar e abrir Instagram',
    instagramPaste: 'Cole a mensagem na conversa do Instagram.',
    shareFailed: 'Não foi possível compartilhar. Você pode copiar o link.',
  },
  /** Compartilhar o repertório publicado de um evento por link (BR40). */
  setlistShare: {
    title: 'Compartilhar o repertório',
    intro:
      'Gere um link para qualquer pessoa ver e tocar este repertório, mesmo sem conta. Vai só o que foi publicado, sem local nem pessoas.',
    loading: 'Verificando o compartilhamento',
    create: 'Gerar link',
    createAnother: 'Gerar outro link',
    creating: 'Gerando o link',
    activeLinks: (count: number) => (count === 1 ? '1 link ativo.' : `${count} links ativos.`),
    sharedSince: (date: string) => `Compartilhado desde ${date}.`,
    linkOnce: 'Este link aparece só agora. Copie ou envie; depois, gere outro se precisar.',
    linkLabel: 'Link do repertório',
    message: (title: string, when: string) =>
      `Este é o repertório de “${title}”.\n${when}\n\nAbra o link para ver as músicas e tocar, mesmo sem conta, no Cecília, app de repertórios e cifras.`,
    note: 'Quem tiver o link abre o repertório, mesmo sem conta, e vê sempre a última publicação. Envie só a quem pode vê-lo.',
    copyLink: 'Copiar link do repertório',
    shareLink: 'Compartilhar link do repertório',
    stop: 'Parar de compartilhar',
    stopQuestion: 'Os links já enviados deixam de abrir. Parar de compartilhar?',
    confirmStop: 'Parar',
    stopped: 'Nenhum link deste repertório abre mais.',
    publishFirst: 'Publique o repertório para poder compartilhá-lo.',
    /** Recusas do servidor, pelo código da resposta. */
    refusals: {
      'not-published': 'Publique o repertório para poder compartilhá-lo.',
      'event-cancelled': 'Um evento cancelado não pode ser compartilhado.',
    } as Readonly<Record<string, string>>,
  },
  /** O repertório que um link abre, para quem o recebeu (BR40). */
  sharedSetlist: {
    title: 'Repertório compartilhado',
    receivedLink: 'Repertório recebido',
    opening: 'Abrindo o repertório',
    invalidLink: 'Este link de repertório está incompleto. Peça um novo a quem o enviou.',
    notFoundTitle: 'Este link não abre mais',
    notFoundMessage:
      'Quem compartilhou pode ter parado de compartilhar, ou o evento foi cancelado. Peça um novo link.',
    from: (name: string) => `Compartilhado por ${name}`,
    fromPerson: (name: string) => `Compartilhado por ${name}, no espaço pessoal`,
    revision: (number: number, date: string) => `Publicação ${number}, de ${date}`,
    songsHeading: 'Músicas',
    songsLabel: 'Músicas do repertório',
    keyOf: (key: string) => `Tom ${key}`,
    empty: 'As músicas deste repertório não estão mais na Biblioteca.',
    play: 'Tocar no modo músico',
    useHeading: 'Usar este repertório',
    useHint:
      'Copie para um evento seu ou guarde as músicas numa playlist. A cópia segue separada: mudanças de quem compartilhou não chegam a ela.',
    /** No lugar de "Usar este repertório", para quem abriu o link sem conta. */
    visitor: {
      heading: 'Quer usar este repertório?',
      hint: 'Com uma conta, você copia estas músicas para um evento seu ou as guarda numa playlist.',
    },
    newEvent: 'Criar evento com este repertório',
    saveAsPlaylist: 'Salvar como playlist',
    savingPlaylist: 'Salvando a playlist',
    savedPlaylist: (name: string) => `Playlist “${name}” criada.`,
    openPlaylist: 'Abrir a playlist',
    playlistFallbackName: 'Repertório compartilhado',
    back: 'Voltar ao repertório',
    musicianTag: 'Compartilhado',
    /** No formulário do evento criado a partir do link. */
    eventForm: {
      fromShared: (title: string) => `Repertório: ${title}`,
      hint: 'As músicas serão copiadas para o repertório, nos tons e momentos de lá. Depois de criar, revise e publique.',
      typeNotice: (type: string) =>
        `O repertório é de ${type}: o evento precisa ser do mesmo tipo.`,
      copyFailed:
        'O evento foi criado, mas não foi possível copiar o repertório. Cole o link em "Usar um repertório compartilhado", no repertório.',
    },
    /** No repertório vazio de um evento, colando o link recebido. */
    useInEvent: {
      action: 'Usar um repertório compartilhado',
      hint: 'Cole o link que você recebeu. Só entra o repertório de um evento do mesmo tipo.',
      linkLabel: 'Link recebido',
      copy: 'Copiar o repertório',
      copying: 'Copiando o repertório',
      invalidLink: 'Este não parece um link de repertório da Cecília.',
    },
    typeMismatch: 'Este repertório é de outro tipo de evento e não pode ser copiado para este.',
  },
  /** Afinador (ADR-033, BR26, BR27). */
  metronome: {
    title: 'Metrônomo',
    intro: 'O som é feito no aparelho e funciona sem internet. Para ao sair desta tela.',
    open: 'Abrir o metrônomo',
    /** A unidade ao lado do número. */
    unit: 'bpm',
    tempo: 'Andamento',
    tempoOf: (bpm: number) => `${bpm} batidas por minuto`,
    slower: (by: number) => `Diminuir ${by}`,
    faster: (by: number) => `Aumentar ${by}`,
    tap: 'Marcar com toques',
    tapHint: 'Toque no botão no ritmo da música, duas vezes ou mais.',
    beats: 'Batidas por compasso',
    beatsOf: (beats: number) => (beats === 1 ? 'Sem acento' : String(beats)),
    start: 'Começar',
    stop: 'Parar',
  },
  tuner: {
    title: 'Afinador',
    chromatic: 'Cromático',
    /** Chaves de `TuningId`, de `@missa/chords`. */
    tunings: {
      guitar: 'Violão e guitarra',
      'bass-4': 'Baixo de 4 cordas',
      'bass-5': 'Baixo de 5 cordas',
      cavaquinho: 'Cavaquinho',
      ukulele: 'Ukulele',
      violin: 'Violino',
    },
    playString: 'Toque uma corda',
    playNote: 'Toque uma nota',
    noSound: 'Sem som',
    tighten: 'Aperte a corda',
    loosen: 'Afrouxe a corda',
    belowNote: 'Abaixo da nota',
    aboveNote: 'Acima da nota',
    inTune: 'Afinado',
    /** Desvio em cents inteiros, com o sinal à vista: "−12 cents", "+1 cent", "0 cents". */
    cents: (cents: number) => {
      const sign = cents > 0 ? '+' : cents < 0 ? '−' : '';
      return `${sign}${Math.abs(cents)} ${Math.abs(cents) === 1 ? 'cent' : 'cents'}`;
    },
    /** Nota por extenso para o leitor de tela, da classe de altura (Dó = 0) e da oitava. */
    spokenNote: (pitchClass: number, octave: number) =>
      `${spokenPitchClasses[pitchClass] ?? ''} ${octave}`,
    spokenDeviation: (cents: number) => {
      if (cents === 0) return 'na nota';
      const amount = `${Math.abs(cents)} ${Math.abs(cents) === 1 ? 'cent' : 'cents'}`;
      return `${amount} ${cents < 0 ? 'abaixo' : 'acima'}`;
    },
    /** O que o leitor de tela anuncia: "Mi 2, 12 cents abaixo. Aperte a corda." */
    announcement: (note: string, deviation: string, action: string) =>
      `${note}, ${deviation}. ${action}.`,
    referenceA4: 'Lá de referência',
    /** Opção do Lá de referência: "440 Hz". */
    hertz: (hertz: number) => `${hertz} Hz`,
    instrument: 'Instrumento',
    reading: 'Leitura do afinador',
    strings: 'Cordas',
    stringsHint:
      'Toque numa corda para afinar só por ela. Toque de novo para o afinador reconhecer a corda sozinho.',
    /** Botão da corda: a nota em letras, como na tela, e por extenso. */
    stringName: (note: string, spokenNote: string) => `${note}, ${spokenNote}`,
    /** Atalho do modo músico e das cópias para o afinador. */
    open: 'Abrir o afinador',
    starting: 'Abrindo o microfone…',
    /** Antes da janela de permissão do aparelho, junto do botão que a abre. */
    explaining:
      'Para afinar, a Cecília precisa ouvir o instrumento. O aparelho vai pedir sua permissão.',
    /** Enquanto o navegador ou o aparelho pede a permissão, fora da página. */
    startingHint: 'Se o navegador perguntar, permita o uso do microfone para esta página.',
    privacy:
      'No afinador, o microfone serve só para reconhecer a nota do seu instrumento. O som é analisado no aparelho e nunca é gravado nem enviado.',
    /** Chaves de `MicrophoneFailure`, de `@missa/app-core`. */
    failures: {
      denied: 'Para afinar, permita o uso do microfone.',
      blocked: 'O microfone está bloqueado para a Cecília. Libere nas configurações do aparelho.',
      'no-microphone': 'Nenhum microfone foi encontrado neste aparelho.',
      busy: 'O microfone está em uso por outro app. Feche-o e tente de novo.',
      unsupported: 'Este aparelho ou navegador não permite usar o microfone aqui.',
      'needs-gesture': 'O navegador espera um toque para ligar o microfone.',
    },
    /** Na web toda recusa chega como `denied`: o navegador pode não perguntar de novo. */
    browserPermissionHelp:
      'Se o navegador não perguntar de novo, libere o microfone para este site nas permissões do navegador, no ícone ao lado do endereço.',
    allowMicrophone: 'Permitir microfone',
    tryAgain: 'Tentar de novo',
    start: 'Começar a afinar',
    openSettings: 'Abrir configurações',
  },
  /** Escolha de data e hora no app. */
  pickers: {
    chooseDate: 'Escolher data',
    previousMonth: 'Mês anterior',
    nextMonth: 'Próximo mês',
    weekdayInitials: {
      sunday: 'D',
      monday: 'S',
      tuesday: 'T',
      wednesday: 'Q',
      thursday: 'Q',
      friday: 'S',
      saturday: 'S',
    },
    dayOfYear: (dayAndMonth: string, year: string) => `${dayAndMonth} de ${year}`,
    chooseTime: 'Escolher',
    hour: 'Hora',
    minutes: 'Minutos',
    hourOption: (value: string) => `${value} horas`,
    minuteOption: (value: string) => `${value} minutos`,
    useTime: (time: string) => `Usar ${time}`,
  },
  capo: {
    label: 'Capotraste',
    none: 'Sem capotraste',
    fret: (n: number) => `${n}ª casa`,
    /** Rótulo curto do botão, em listas: "Capo 2". */
    short: (n: number) => `Capo ${n}`,
    noneShort: 'Sem capo',
    buttonPrefix: (label: string) => `${label}: `,
    soundsIn: (key: string) => `A música continua soando em ${key}.`,
    soundsLabel: 'Soa em',
    playsLabel: 'Você toca',
    playsShapes: (shape: string) => `Você toca as formas de ${shape}`,
    shapesOf: (shape: string) => `formas de ${shape}`,
    openShapes: 'Formas abertas, sem pestana',
    neck: 'Casa do capotraste',
    done: 'Pronto',
    summary: (key: string, capo: number, shape: string) =>
      `Tom ${key} · Capotraste na ${capo}ª casa · Toque em ${shape}`,
    edit: 'Tom e capotraste',
    save: 'Salvar ajuste',
    sound: 'Tom que soa',
    notice: 'Se a música já estiver na playlist, o ajuste será atualizado.',
    savedKey: (key: string) => `Tom da playlist: ${key}`,
    reset: 'Voltar ao tom da playlist',
  },
  homeTour: {
    step: (current: number, total: number) => `Passo ${current} de ${total}`,
    skip: 'Pular',
    back: 'Voltar',
    next: 'Próximo',
    finish: 'Concluir',
    replay: 'Rever tour',
    begin: 'Começar',
    /** Só na web: sem um controle para destacar no Início, o app não tem as boas-vindas nem o fim. */
    steps: {
      welcome: {
        title: 'Conheça o seu Cecília',
        text: 'Um passeio rápido por tudo o que ajuda você a preparar, ensaiar e tocar. Você pode pular quando quiser.',
        features: ['Preparar', 'Ensaiar', 'Tocar'],
      },
      space: {
        title: 'Escolha onde você está',
        text: 'Alterne entre o seu espaço pessoal, que só você vê, e os ministérios de que participa. Os eventos mudam junto.',
        features: ['Meu espaço', 'Seus ministérios'],
      },
      events: {
        title: 'Eventos e repertório',
        text: 'Missas, ensaios e retiros ficam aqui. Abra um evento para ver as músicas e quem está na escala. Com permissão, você monta o repertório, define os tons e publica para todos.',
        features: ['Momentos da missa', 'Escala de músicos', 'PDF e PowerPoint'],
      },
      calendar: {
        title: 'Calendário litúrgico',
        text: 'Veja o dia e a cor litúrgica ao lado dos eventos, para escolher as músicas de cada celebração.',
        features: ['Dia litúrgico', 'Eventos do dia'],
      },
      library: {
        title: 'Biblioteca de cifras',
        text: 'Busque pelo título ou pelo artista e filtre pelo momento da missa. Na cifra, mude o tom, use o capotraste e abra o modo músico, com letra grande e rolagem automática.',
        features: ['Tom e capotraste', 'Desenho dos acordes', 'Modo músico'],
      },
      playlists: {
        title: 'As suas playlists',
        text: 'Junte músicas para estudar, cada uma com o seu tom e o seu capotraste. Quem coordena pode transformar a lista em evento.',
        features: ['Listas pessoais', 'Vira evento'],
      },
      downloads: {
        title: 'Toque sem internet',
        text: 'Baixe o repertório antes de sair de casa. A cópia fica neste aparelho por alguns dias: confira se ela ainda abre antes da celebração.',
        features: ['Repertórios', 'Cópia no aparelho'],
      },
      instrument: {
        title: 'Afinador e metrônomo',
        text: 'Afine o instrumento pelo microfone, sem gravar nada, e treine no andamento certo com o metrônomo, que vem logo em seguida.',
        features: ['Afinador', 'Metrônomo'],
      },
      vocal: {
        title: 'Treino vocal',
        text: 'Aqueça a voz antes de cantar e evolua por trilhas. O app ouve você, sem gravar, e diz se a nota está no lugar.',
        features: ['Aquecimento', 'Trilhas', 'Retorno pela voz'],
      },
      team: {
        title: 'O seu ministério',
        text: 'Veja quem participa e o papel de cada pessoa. Quem coordena convida por link e define as permissões. No espaço pessoal, é aqui que você cria um ministério ou entra em um.',
        features: ['Membros', 'Convites', 'Permissões'],
      },
      profile: {
        title: 'Do seu jeito',
        text: 'No Perfil, escolha o tema e as cores, decida quais avisos quer receber e cuide da sua conta.',
        features: ['Tema e cores', 'Avisos', 'Conta'],
      },
      start: {
        title: 'Tudo pronto. Por onde começar?',
        text: 'Escolha um caminho ou conclua para ficar no Início. Para refazer este passeio, use Rever tour, abaixo dos atalhos.',
        features: [],
      },
      /** Só no app: as abas ficam fora do Início, que é o que o destaque alcança. */
      sections: {
        title: 'E tem mais nas abas',
        text: 'Em Playlists, monte listas com o seu tom. Em Ministério, veja a equipe e os convites. Em Perfil, ajuste o tema e os avisos. Para rever este tour, use o botão Rever tour.',
        features: [],
      },
    },
    /** O passo do instrumento onde o afinador está desligado (na web, por configuração). */
    metronomeOnly: {
      title: 'Metrônomo',
      text: 'Treine no andamento certo, com o acento do compasso. Você também pode achar o andamento tocando no ritmo.',
      features: ['Andamento', 'Marcar com toques'],
    },
    actions: {
      createEvent: 'Criar evento',
      searchSongs: 'Buscar músicas',
      joinMinistry: 'Criar ou entrar em um ministério',
    },
  },
  home: {
    greeting: (name: string) => `Olá, ${name}`,
    hello: 'Olá',
    ministryAndRole: (ministry: string, role: string) => `${ministry} · seu papel: ${role}`,
    yourRole: (role: string) => `Seu papel: ${role}`,
    createNext: 'Crie a próxima missa, ensaio ou retiro para preparar o repertório.',
    shortcuts: 'Atalhos',
    searchSongs: 'Buscar músicas',
    nextEvent: 'Próximo evento',
    alsoInProgress: 'Também em andamento',
    agenda: 'Agenda a seguir',
    noOtherEvents: 'Nenhum outro evento agendado.',
    allEvents: 'Ver todos os eventos',
    openEvent: 'Abrir evento',
    openEventNamed: (title: string) => `Abrir evento ${title}`,
    waitForEvents: 'Quando a coordenação criar um evento, ele aparece aqui.',
  },
  calendar: {
    title: 'Calendário litúrgico',
    /** Fim do nome da célula de hoje: "20 de dezembro, …, hoje"; a data vem antes, como nas outras. */
    today: 'hoje',
    goToToday: 'Ir para hoje',
    demoData: 'Dados de demonstração; a fonte oficial ainda não foi definida.',
    loading: 'Carregando o calendário',
    weekdays: {
      sunday: 'Dom',
      monday: 'Seg',
      tuesday: 'Ter',
      wednesday: 'Qua',
      thursday: 'Qui',
      friday: 'Sex',
      saturday: 'Sáb',
    },
    celebrationAndColor: (celebration: string, color: string) => `${celebration}, cor ${color}`,
    eventCount: (count: number) => `${count} evento(s)`,
    /** Datas de uma repetição além dos 90 dias, que ainda não são eventos (BR42). */
    projectedCount: (count: number) =>
      count === 1 ? '1 data prevista' : `${count} datas previstas`,
    projectedOfDay: 'Datas previstas',
    legend:
      'O círculo mostra a cor litúrgica e o traço indica dia com evento; o traço vazado, data prevista de uma repetição.',
    weeksLegend: 'Semanas começam no domingo. O traço indica dia com evento.',
    detailsOf: (day: string) => `Detalhes de ${day}`,
    eventsOfDay: 'Eventos do dia',
    noEvents: 'Nenhum evento nesta data.',
    createHere: 'Criar evento nesta data',
  },
  /** A página da web que oferece o app Android a quem já usa o Cecília (BR80). */
  androidApp: {
    intro: 'O Cecília também é um aplicativo para Android. A conta é a mesma da web.',
    title: 'App para Android',
    soon: 'Em breve o Cecília estará na Google Play.',
    soonWithApk: 'Em breve o Cecília estará na Google Play. Até lá, baixe o aplicativo por aqui.',
    otherDevices: 'No iPhone, no iPad e no computador, use o Cecília pelo navegador.',
  },
  /** O pedido de ajuda: voluntário, sem prometer nem tirar nada de quem não contribui (BR79). */
  support: {
    intro:
      'O Cecília é gratuito. Se ele ajuda você, contribua com os custos de mantê-lo no ar: o valor que quiser, quando quiser.',
    voluntary: 'A contribuição é voluntária: nada muda na sua conta, com ou sem ela.',
    scan: 'No aplicativo do seu banco, escolha pagar com Pix e leia o QR Code. Se o banco estiver neste mesmo aparelho, copie o código e cole em “Pix Copia e Cola”.',
    copied: 'Código Pix copiado. Cole no aplicativo do seu banco e escolha o valor.',
    copyFailed: 'Não foi possível copiar. No aplicativo do seu banco, use a chave Pix desta tela.',
    key: 'Chave Pix (e-mail)',
    receiver: 'Quem recebe',
    app: {
      title: 'Ajudar o Cecília',
      text: 'Sua contribuição ajuda a pagar os custos do app.',
      qrCode: 'QR Code do Pix do Cecília',
      copy: 'Copiar Pix do Cecília',
      check: 'Antes de confirmar, confira no banco se o nome é este.',
    },
    partner: {
      title: 'Doar à Aliança de Misericórdia',
      text: 'A Aliança de Misericórdia, em Belo Horizonte, é parceira do Cecília. O que você doar aqui vai direto para ela, não para o Cecília.',
      qrCode: 'QR Code do Pix da Aliança de Misericórdia',
      copy: 'Copiar Pix da Aliança',
      check:
        'Antes de confirmar, confira no banco se quem recebe é a Fraternidade de Belo Horizonte.',
    },
  },
  /** O que o backend escreve: o e-mail e os nomes que ele grava ou devolve. */
  server: {
    passwordReset: {
      subject: 'Redefinir a senha da sua conta Cecília',
      requested: 'Recebemos um pedido para redefinir a senha da sua conta Cecília.',
      openLink: (minutes: number) =>
        `Abra o link para escolher uma nova senha. Ele vale por ${minutes} minutos e só funciona uma vez:`,
      ignore: 'Se você não pediu, ignore este e-mail: a senha continua a mesma.',
    },
    accountDeletion: {
      subject: 'Pedido de exclusão da sua conta Cecília',
      requested:
        'Recebemos um pedido para excluir a sua conta Cecília, e as sessões abertas foram encerradas.',
      undo: (days: number) =>
        `Você tem ${days} dias para desistir: basta entrar de novo na conta. Passado o prazo, nome, e-mail e senha são apagados e a conta não pode ser recuperada.`,
      notYou:
        'Se não foi você quem pediu, entre na conta para cancelar o pedido e troque a senha em “Esqueci a senha”.',
    },
    /** Nome gravado no espaço pessoal; as telas o mostram a partir de `ministries`. */
    personalSpaceName: 'Meu espaço',
    /** Papéis com que todo ministério começa; ficam gravados no banco. */
    coordinatorRole: 'Coordenação',
    musicianRole: 'Músicos',
    /** No lugar do nome de uma conta que não existe mais. */
    removedAccount: 'Conta removida',
    templateApproved: 'Template aprovado.',
    /** Registro da auditoria quando a moderação aprova uma versão. */
    versionApproved: 'Versão aprovada.',
    /** Gravado no registro vazio que a exclusão de conta deixa (ADR-022). */
    erasedAccount: 'Conta excluída',
    /**
     * As notificações dos avisos (BR44, BR45): só o título, o dia e a hora do evento e o motivo,
     * sem local, músicas, membros ou nome do ministério. O dia e a hora chegam já no fuso do local.
     */
    reminders: {
      setlistTitle: 'Repertório por publicar',
      setlistBody: (event: string, when: string) =>
        `O repertório de ${event} de ${when} ainda não foi publicado.`,
      startTitle: (event: string, leadMinutes: number) =>
        leadMinutes >= 1440
          ? `${event} começa amanhã`
          : leadMinutes >= 60
            ? `${event} começa em ${leadMinutes / 60} ${leadMinutes === 60 ? 'hora' : 'horas'}`
            : `${event} começa em ${leadMinutes} minutos`,
      /** "sexta, 19 de dezembro, às 17h". */
      when: (weekday: string, date: string, time: string) => `${weekday}, ${date}, às ${time}`,
      /** Sem o nome de quem não vai nem o motivo: a prévia aparece com a tela bloqueada. */
      roster: {
        'roster-assigned': {
          title: 'Você está na escala',
          body: (event: string, when: string) => `${event}, ${when}. Responda se você vai.`,
        },
        'roster-rescheduled': {
          title: 'A data do evento mudou',
          body: (event: string, when: string) => `${event}, ${when}. Responda de novo se você vai.`,
        },
        'roster-reminder': {
          title: 'Falta responder à escala',
          body: (event: string, when: string) => `${event}, ${when}. Responda se você vai.`,
        },
        'roster-declined': {
          title: 'Alguém da escala não pode ir',
          body: (event: string, when: string) => `${event}, ${when}. Abra o evento para ver quem.`,
        },
      },
    },
    /** Contas novas, para quem administra a plataforma: só os nomes abreviados (BR85). */
    signups: {
      title: (count: number) =>
        count === 1 ? 'Conta nova no Cecília' : `${count} contas novas no Cecília`,
      body: (name: string, others: number) =>
        others === 0
          ? `${name} acabou de entrar.`
          : `${name} e mais ${others} ${others === 1 ? 'pessoa' : 'pessoas'} acabaram de entrar.`,
      /** No lugar de um nome sem nenhuma letra. */
      unnamed: 'Alguém',
      digestSubject: (count: number) =>
        count === 1 ? '1 conta nova no Cecília' : `${count} contas novas no Cecília`,
      digestIntro: (count: number, date: string) =>
        count === 1
          ? `Em ${date}, 1 pessoa criou conta no Cecília:`
          : `Em ${date}, ${count} pessoas criaram conta no Cecília:`,
      digestOthers: (count: number) => `e mais ${count}`,
      digestOpen: 'Veja as contas na área de administração:',
      digestTurnOff: 'Para não receber este resumo, desligue-o na mesma área, em “Contas novas”.',
    },
  },
};
