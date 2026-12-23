/** Corpo da decisão que aprova uma versão: a moderação só decide, sem registrar autorização. */
export const approve = () => ({ kind: 'approve' as const });
