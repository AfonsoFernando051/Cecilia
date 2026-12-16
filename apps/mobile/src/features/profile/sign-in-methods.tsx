import { useGoogleLink, useMessages } from '@missa/app-core';
import { CircleCheck, KeyRound } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { BottomSheet } from '../../ui/bottom-sheet';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { StatusMessage } from '../../ui/states';
import { Body, Heading, Muted, Strong } from '../../ui/text';
import { ChangePasswordForm, ConnectGoogleForm, CreatePasswordForm } from './method-forms';
import { IconTile, ProfileList } from './profile-list';

type OpenSheet = 'google' | 'password' | 'change-password' | null;

/**
 * Com o que a conta entra, uma linha por meio. O formulário só abre quando a pessoa pede, numa
 * folha: conectar o Google (ADR-029), dar senha à conta criada por ele (ADR-038), onde o aparelho
 * tem o Google, ou trocar a senha pelo e-mail.
 */
export function SignInMethods({ email }: { readonly email: string }) {
  const t = useMessages();
  const text = t.account.signInMethods;
  const { colors } = useTheme();
  const { loading, unknown, linked, hasPassword, requestCredential } = useGoogleLink();
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const open = (which: OpenSheet) => () => {
    setNotice(null);
    setSheet(which);
  };
  const close = () => setSheet(null);
  // Quando dá certo, o botão que abriu a folha sai da tela; o aviso diz o que mudou.
  const finish = (result: string) => {
    setSheet(null);
    setNotice(result);
  };

  const google = (requestCredential || linked) && (
    <Method
      key="google"
      mark={
        <Text style={{ color: colors.secondaryForeground, fontFamily: fonts.bold, fontSize: 17 }}>
          {text.google.charAt(0)}
        </Text>
      }
      name={text.google}
      detail={linked ? text.inUse : text.googleAvailable}
    >
      {linked ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <CircleCheck size={16} strokeWidth={1.75} color={colors.success} />
          <Strong style={{ color: colors.success, fontSize: 13 }}>{text.connected}</Strong>
        </View>
      ) : (
        <Button label={text.connectGoogle} variant="outline" onPress={open('google')} />
      )}
    </Method>
  );
  const password = (
    <Method
      key="password"
      mark={<KeyRound size={20} strokeWidth={1.75} color={colors.secondaryForeground} />}
      name={text.password}
      detail={hasPassword ? text.inUse : text.noPassword}
    >
      {hasPassword ? (
        <Button label={text.changePassword} variant="outline" onPress={open('change-password')} />
      ) : (
        requestCredential && (
          <Button label={text.createPassword} variant="outline" onPress={open('password')} />
        )
      )}
    </Method>
  );

  return (
    <View style={{ gap: 12 }}>
      <Heading>{text.title}</Heading>
      {loading || unknown ? (
        <Panel>
          <Muted>{loading ? t.account.googleChecking : t.account.googleUnknown}</Muted>
        </Panel>
      ) : (
        <ProfileList>{linked ? [google, password] : [password, google]}</ProfileList>
      )}
      {notice && <StatusMessage>{notice}</StatusMessage>}
      {sheet === 'google' && requestCredential && (
        <BottomSheet title={text.connectGoogleTitle} onClose={close}>
          <SheetBody intro={text.connectGoogleIntro}>
            <ConnectGoogleForm
              requestCredential={requestCredential}
              onConnected={() => finish(text.googleConnected)}
            />
          </SheetBody>
        </BottomSheet>
      )}
      {sheet === 'password' && requestCredential && (
        <BottomSheet title={text.createPassword} onClose={close}>
          <SheetBody intro={text.createPasswordIntro(email)}>
            <CreatePasswordForm
              requestCredential={requestCredential}
              onCreated={() => finish(t.account.passwordCreated(email))}
            />
          </SheetBody>
        </BottomSheet>
      )}
      {sheet === 'change-password' && (
        <BottomSheet title={text.changePassword} onClose={close}>
          <SheetBody>
            <ChangePasswordForm email={email} />
          </SheetBody>
        </BottomSheet>
      )}
    </View>
  );
}

function SheetBody({ intro, children }: { readonly intro?: string; readonly children: ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      {intro && <Body>{intro}</Body>}
      {children}
    </View>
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
  const { spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: spacing[3],
        rowGap: 10,
        minHeight: 72,
        paddingHorizontal: 14,
        paddingVertical: 12,
      }}
    >
      <IconTile>{mark}</IconTile>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 128, gap: 1 }}>
        <Strong style={{ fontSize: 15, lineHeight: 20 }}>{name}</Strong>
        <Muted style={{ fontSize: 13, lineHeight: 18 }}>{detail}</Muted>
      </View>
      {children}
    </View>
  );
}
