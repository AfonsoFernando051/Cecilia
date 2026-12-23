import { useMessages } from '@missa/app-core';
import type { PlatformRole, User } from '@missa/domain';
import { Button } from '../../ui/button';
import { ConfirmButton } from '../../ui/confirm-dialog';

interface RoleButtonProps {
  readonly user: User;
  readonly role: PlatformRole;
  readonly own: boolean;
  readonly disabled: boolean;
  readonly onChange: (granted: boolean) => void;
}

/** Concede ou retira um papel; o de administrador pede confirmação. */
export function RoleButton({ user, role, own, disabled, onChange }: RoleButtonProps) {
  const t = useMessages();
  const granted = !(role === 'admin' ? user.isAdmin : user.isModerator);
  const label = (granted ? t.administration.grant : t.administration.remove)[role];
  const accessibilityLabel = t.administration.actionFor(label, user.displayName);

  if (role !== 'admin') {
    return (
      <Button
        label={label}
        accessibilityLabel={accessibilityLabel}
        variant="outline"
        disabled={disabled}
        onPress={() => onChange(granted)}
      />
    );
  }

  const confirmation = () => {
    if (granted) return t.administration.grantAdminMessage(user.displayName);
    return own
      ? t.administration.removeOwnAdminMessage
      : t.administration.removeAdminMessage(user.displayName);
  };

  return (
    <ConfirmButton
      label={label}
      accessibilityLabel={accessibilityLabel}
      variant="outline"
      disabled={disabled}
      title={label}
      message={confirmation()}
      confirmLabel={label}
      confirmVariant={granted ? 'primary' : 'destructive'}
      onConfirm={() => onChange(granted)}
    />
  );
}
