/** Small bridge so the same app works in a browser and as the Mac app (Tauri). */
export const isDesktop = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/** Save the exported album: a save dialog in the Mac app, a normal download in the browser. */
export async function saveHtmlFile(filename: string, file: Blob): Promise<'saved' | 'cancelled'> {
  if (isDesktop) {
    const [{ save }, { writeFile }] = await Promise.all([
      import('@tauri-apps/plugin-dialog'),
      import('@tauri-apps/plugin-fs'),
    ]);
    const path = await save({ defaultPath: filename, filters: [{ name: 'Web page', extensions: ['html'] }] });
    if (!path) return 'cancelled';
    await writeFile(path, new Uint8Array(await file.arrayBuffer()));
    return 'saved';
  }

  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'saved';
}

/** Open a link in the person's own browser rather than inside the app window. */
export async function openExternal(url: string) {
  if (isDesktop) {
    const { openUrl } = await import('@tauri-apps/plugin-opener');
    await openUrl(url);
  } else {
    window.open(url, '_blank', 'noopener');
  }
}
