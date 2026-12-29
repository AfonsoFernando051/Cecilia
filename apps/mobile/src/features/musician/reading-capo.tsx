import { isBass, useMessages, usePreferences } from '@missa/app-core';
import { CapoControl } from '../../ui/capo-control';
import { Muted } from '../../ui/text';

/**
 * O capotraste de quem lê para o violão. No Modo Baixo ele não se aplica: no lugar, o aviso de
 * que a cifra está no tom que soa (BR68).
 */
export function ReadingCapo(props: {
  readonly soundKey: string;
  readonly value: number;
  readonly onChange: (fret: number) => void;
}) {
  const t = useMessages().musician;
  const { instrument } = usePreferences();
  if (!isBass(instrument)) return <CapoControl {...props} />;
  return (
    <Muted>
      {props.value > 0 ? t.bassKeyWithCapo(props.soundKey, props.value) : t.bassKey(props.soundKey)}
    </Muted>
  );
}
