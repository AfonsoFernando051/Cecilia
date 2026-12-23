import { useMessages } from '@missa/app-core';
import { MelodyNotes, type MelodyNotesProps } from '../../ui/melody-notes';
import { Heading, Muted } from '../../ui/text';

/** As notas extremas da melodia no envio de uma cifra: opcionais (BR54). */
export function MelodyFields(props: MelodyNotesProps) {
  const t = useMessages().melody;
  return (
    <>
      <Heading>{t.title}</Heading>
      <Muted>{t.hint}</Muted>
      <MelodyNotes {...props} />
    </>
  );
}
