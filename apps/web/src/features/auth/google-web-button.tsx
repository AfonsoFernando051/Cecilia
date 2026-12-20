'use client';

import { useEffect, useRef } from 'react';
import { useGoogleWeb, type GoogleButtonRequest } from './google-web';

/**
 * O botão do Google, onde o ambiente o oferece. Quem pede só recebe o token ou o aviso de
 * falha: as respostas mais recentes valem sem redesenhar o botão, que o Google põe num
 * quadro próprio.
 */
export function GoogleWebButton(request: GoogleButtonRequest) {
  const google = useGoogleWeb();
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(request);
  useEffect(() => {
    latest.current = request;
  });

  useEffect(() => {
    if (!google || !host.current) return;
    return google.renderButton(host.current, {
      onCredential: (idToken) => latest.current.onCredential(idToken),
      onFailure: () => latest.current.onFailure(),
      ...(request.purpose ? { purpose: request.purpose } : {}),
    });
  }, [google, request.purpose]);

  if (!google) return null;
  // O quadro do Google é claro: com o esquema escuro da página em volta, o navegador pintaria um
  // fundo branco atrás do botão.
  return (
    <div
      ref={host}
      data-testid="google-button"
      className="flex min-h-11 justify-center scheme-light"
    />
  );
}
