import { setlistFileTypes } from '@missa/api-client';
import { Directory, File, Paths } from 'expo-file-system';
import { createLocalId } from './create-local-id';

/** O iOS reconhece o arquivo pelo identificador de tipo; o Android, pelo tipo de mídia. */
const UNIFORM_TYPES: Readonly<Record<string, string>> = {
  [setlistFileTypes.pdf]: 'com.adobe.pdf',
  [setlistFileTypes.pptx]: 'org.openxmlformats.presentationml.presentation',
};

export async function shareFile(bytes: ArrayBuffer, filename: string, type: string): Promise<void> {
  const { isAvailableAsync, shareAsync } = await import('expo-sharing');
  if (!(await isAvailableAsync())) throw new Error('File sharing is unavailable');
  const directory = new Directory(Paths.cache, `setlist-file-${createLocalId()}`);
  const file = new File(directory, filename);
  await directory.create();
  try {
    await file.write(bytes);
    const uniformType = UNIFORM_TYPES[type];
    await shareAsync(file.uri, { mimeType: type, ...(uniformType ? { UTI: uniformType } : {}) });
  } finally {
    await directory.delete();
  }
}
