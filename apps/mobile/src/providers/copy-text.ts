/** Copia para a área de transferência; o módulo nativo só é carregado quando a pessoa pede. */
export async function copyText(text: string): Promise<void> {
  const Clipboard = await import('expo-clipboard');
  if (!(await Clipboard.setStringAsync(text))) throw new Error('Clipboard unavailable');
}
