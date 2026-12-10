import { Directory, File, Paths } from 'expo-file-system';
import { createLocalId } from './create-local-id';

export async function sharePdf(bytes: ArrayBuffer, filename: string): Promise<void> {
  const { isAvailableAsync, shareAsync } = await import('expo-sharing');
  if (!(await isAvailableAsync())) throw new Error('PDF sharing is unavailable');
  const directory = new Directory(Paths.cache, `setlist-pdf-${createLocalId()}`);
  const file = new File(directory, filename);
  await directory.create();
  try {
    await file.write(bytes);
    await shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
  } finally {
    await directory.delete();
  }
}
