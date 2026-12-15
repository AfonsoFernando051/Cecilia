'use client';

import { useGoogleLink, useMessages } from '@missa/app-core';
import { CircleCheck, KeyRound } from 'lucide-react';
import { useId, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Button, ButtonLink } from '../../components/ui/button';
import { useGoogleWeb } from '../auth/google-web';
import { ConnectGoogleForm } from './connect-google-form';
import { CreatePasswordForm } from './create-password-form';
import { IconTile } from './icon-tile';
import { MethodDialog } from './method-dialog';

type OpenDialog = 'google' | 'password' | null;

/**
 * Com o que a conta entra, uma linha por meio. O formulário só abre quando a pessoa pede: conectar
 * o Google (ADR-029) ou dar senha à conta criada por ele (ADR-038), onde o ambiente tem o Google.
 */
export function SignInMethods({ email }: { readonly email: string }) {
  const t = useMessages();
  const text = t.account.signInMethods;
  const titleId = useId();
  const canUseGoogle = useGoogleWeb() !== null;
  const { loading, unknown, linked, hasPassword } = useGoogleLink();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  const open = (which: OpenDialog) => (click: MouseEvent<HTMLButtonElement>) => {
    opener.current = click.currentTarget;
    setNotice(null);
    setDialog(which);
  };
  const finish = (result: string) => {
    setDialog(null);
    setNotice(result);
  };
  const closing = {
    onClose: () => setDialog(null),
    // Quando dá certo, o botão que abriu o diálogo sai da tela: o foco vai para o aviso.
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      (noticeRef.current ?? opener.current)?.focus();
    },
  };

  const google = (canUseGoogle || linked) && (
    <Method
      key="google"
      mark={<span className="text-[17px] font-extrabold">{text.google.charAt(0)}</span>}
      name={text.google}
      detail={linked ? text.inUse : text.googleAvailable}
    >
      {linked ? (
        <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-success">
          <CircleCheck aria-hidden size={16} strokeWidth={1.75} />
          {text.connected}
        </span>
      ) : (
        <Button variant="outline" size="sm" onClick={open('google')}>
          {text.connectGoogle}
        </Button>
      )}
    </Method>
  );
  const password = (
    <Method
      key="password"
      mark={<KeyRound size={20} strokeWidth={1.75} />}
      name={text.password}
      detail={hasPassword ? text.inUse : text.noPassword}
    >
      {hasPassword ? (
        // Trocar uma senha que já existe prova a posse do e-mail (ADR-038).
        <ButtonLink href="/recover" variant="outline" size="sm">
          {text.changePassword}
        </ButtonLink>
      ) : (
        canUseGoogle && (
          <Button variant="outline" size="sm" onClick={open('password')}>
            {text.createPassword}
          </Button>
        )
      )}
    </Method>
  );

  return (
    <section aria-labelledby={titleId} className="grid min-w-0 gap-3">
      <h2 id={titleId}>{text.title}</h2>
      {loading || unknown ? (
        <p className="panel p-4 text-muted-foreground">
          {loading ? t.account.googleChecking : t.account.googleUnknown}
        </p>
      ) : (
        <ul className="panel divided">{linked ? [google, password] : [password, google]}</ul>
      )}
      {notice && (
        <p
          ref={noticeRef}
          role="status"
          tabIndex={-1}
          className="text-sm font-semibold wrap-anywhere text-success"
        >
          {notice}
        </p>
      )}
      <MethodDialog
        title={text.connectGoogleTitle}
        intro={text.connectGoogleIntro}
        open={dialog === 'google'}
        {...closing}
      >
        <ConnectGoogleForm onConnected={() => finish(text.googleConnected)} />
      </MethodDialog>
      <MethodDialog
        title={text.createPassword}
        intro={text.createPasswordIntro(email)}
        open={dialog === 'password'}
        {...closing}
      >
        <CreatePasswordForm onCreated={() => finish(t.account.passwordCreated(email))} />
      </MethodDialog>
    </section>
  );
}

interface MethodProps {
  readonly mark: ReactNode;
  readonly name: string;
  readonly detail: string;
  /** A situação ou o que dá para fazer. */
  readonly children: ReactNode;
}

function Method({ mark, name, detail, children }: MethodProps) {
  return (
    <li className="flex min-h-18 flex-wrap items-center gap-x-3 gap-y-2.5 px-3.5 py-3">
      <IconTile>{mark}</IconTile>
      <span className="grid min-w-0 flex-[1_1_8rem] gap-px">
        <span className="text-[15px] leading-5 font-bold">{name}</span>
        <span className="text-[13px] leading-[18px] text-muted-foreground">{detail}</span>
      </span>
      {children}
    </li>
  );
}
