import { useLeaveMinistry, useMessages } from '@missa/app-core';
import { useTheme } from '../../theme/theme';
import { ConfirmButton } from '../../ui/confirm-dialog';
import { Body } from '../../ui/text';

/** A aba mostra o ministério em uso: ao sair, ela já passa a mostrar o "Meu espaço". */
const stayOnTab = () => undefined;

/** Qualquer membro sai por conta própria, sem depender da coordenação (BR87). */
export function LeaveMinistry({ ministryId }: { readonly ministryId: string }) {
  const words = useMessages().ministries;
  const { colors } = useTheme();
  const { leave, pending, error } = useLeaveMinistry(ministryId, stayOnTab);
  return (
    <>
      <ConfirmButton
        label={words.leave}
        variant="outline"
        title={words.leave}
        message={words.leaveQuestion}
        confirmLabel={words.confirmLeave}
        confirmVariant="destructive"
        disabled={pending}
        onConfirm={leave}
      />
      {error && (
        <Body accessibilityRole="alert" style={{ color: colors.destructive }}>
          {error}
        </Body>
      )}
    </>
  );
}
