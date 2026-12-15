/** IDs estáveis das fixtures fictícias, usados por telas de exemplo e testes. */
export const MOCK_IDS = {
  users: { ana: 'user-ana', bruno: 'user-bruno', carla: 'user-carla' },
  ministries: { parish: 'ministry-parish', youth: 'ministry-youth' },
  roles: {
    parishCoordination: 'role-parish-coordination',
    parishMusicians: 'role-parish-musicians',
    parishVocal: 'role-parish-vocal',
    youthCoordination: 'role-youth-coordination',
    youthMusicians: 'role-youth-musicians',
  },
  members: {
    ana: 'member-parish-ana',
    bruno: 'member-parish-bruno',
    carla: 'member-parish-carla',
    anaYouth: 'member-youth-ana',
    carlaYouth: 'member-youth-carla',
  },
  events: {
    rehearsal: 'event-rehearsal',
    sundayMass: 'event-sunday-mass',
    nextSundayMass: 'event-next-sunday-mass',
    cancelledMass: 'event-cancelled-mass',
    youthMass: 'event-youth-mass',
  },
  artists: { group: 'artist-group-example', choir: 'artist-choir-example' },
  songs: {
    morningLight: 'song-morning-light',
    pending: 'song-pending',
    removed: 'song-removed',
    reported: 'song-simple-offering',
    guitarCircle: 'song-guitar-circle',
  },
  /** Códigos de link já gerados, com o formato dos reais: abrem mesmo depois de recarregar. */
  sharedSetlists: { sundayMass: 'demo-missa-das-10h-compartilhada' },
} as const;
