import { act } from '@testing-library/react';
import type { GoogleButtonRequest, GoogleWeb } from '../features/auth/google-web';

/** O botão do Google, desenhado pelo próprio Google, como o teste o enxerga. */
export function fakeGoogleWeb() {
  const requests: GoogleButtonRequest[] = [];
  let drawn = 0;
  let removed = 0;
  const web: GoogleWeb = {
    renderButton(host, request) {
      requests.push(request);
      drawn += 1;
      host.dataset.drawn = 'true';
      return () => {
        removed += 1;
      };
    },
  };
  const latest = () => {
    const request = requests.at(-1);
    if (!request) throw new Error('O botão do Google ainda não foi desenhado.');
    return request;
  };
  return {
    web,
    drawn: () => drawn,
    removed: () => removed,
    /** A pessoa escolheu uma conta no botão e o Google devolveu o token. */
    deliver: (idToken: string) => act(() => latest().onCredential(idToken)),
    /** O botão não pôde ser carregado, ou o Google recusou. */
    fail: () => act(() => latest().onFailure()),
  };
}
