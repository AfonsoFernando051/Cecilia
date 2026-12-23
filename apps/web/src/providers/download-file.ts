export async function downloadFile(
  file: ArrayBuffer,
  filename: string,
  type: string,
): Promise<void> {
  const url = URL.createObjectURL(new Blob([file], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    // Allow the browser to start reading the object URL after the click.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
