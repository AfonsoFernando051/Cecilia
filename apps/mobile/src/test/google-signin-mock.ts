/** Substituto da biblioteca nativa do Google: o aparelho "responde" o que o teste mandar. */
export const google = {
  configure: jest.fn(),
  checkPlayServices: jest.fn(async () => undefined),
  presentExplicitSignIn: jest.fn(
    async (): Promise<{ type: string; data: { idToken: string } | null }> => ({
      type: 'success',
      data: { idToken: 'token-do-google' },
    }),
  ),
  signOut: jest.fn(async () => undefined),
};

export const GoogleOneTapSignIn = google;

export const statusCodes = {
  SIGN_IN_CANCELLED: 'SIGN_IN_CANCELLED',
  PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE',
  DEVELOPER_ERROR: 'DEVELOPER_ERROR',
};

export const isErrorWithCode = (error: unknown): error is { code: string } =>
  typeof error === 'object' && error !== null && 'code' in error;

/** Erro como o código nativo o entrega. */
export const nativeError = (code: string) => Object.assign(new Error(code), { code });
