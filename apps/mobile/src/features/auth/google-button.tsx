import { describeGoogleSignInError, useSession, useMessages } from '@missa/app-core';
import { Muted } from '../../ui/text';
import { useTheme } from '../../theme/theme';
import { GoogleBrandButton } from './google-brand-button';
import { useSubmit } from './use-submit';

/**
 * Aparece só onde a entrada com Google está configurada. O primeiro acesso cria a conta,
 * então o mesmo botão serve à entrada e ao cadastro.
 */
export function GoogleButton() {
  const t = useMessages();
  const { signInWithGoogle } = useSession();
  const { colors } = useTheme();
  const { pending, error, submit } = useSubmit((caught: unknown) =>
    describeGoogleSignInError(caught, t),
  );
  if (!signInWithGoogle) return null;

  return (
    <>
      <GoogleBrandButton
        label={t.auth.continueWithGoogle}
        disabled={pending}
        onPress={() => void submit(signInWithGoogle)}
      />
      {error && (
        <Muted accessibilityLiveRegion="polite" style={{ color: colors.destructive }}>
          {error}
        </Muted>
      )}
    </>
  );
}
