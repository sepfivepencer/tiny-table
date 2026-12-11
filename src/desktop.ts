/** Small bridge so the same app works in a browser and as the Mac app (Tauri). */
export const isDesktop = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export interface Card {
  path: string;
  name: string;
}

export interface CardFile {
  path: string;
  name: string;
  folder: string;
  bytes: number;
  kind: 'jpeg' | 'png' | 'webp' | 'heic' | 'raw';
  /** "2026-11-08T07:12:30", camera local time, when the file has it. */
  takenAt: string | null;
  /** Milliseconds since 1970. */
  modified: number | null;
  rating: number | null;
}

const core = () => import('@tauri-apps/api/core');

export async function listCards(): Promise<Card[]> {
  if (!isDesktop) return [];
  return (await core()).invoke<Card[]>('list_cards');
}

/** Calls back whenever a camera card is inserted or removed. Returns a function that stops listening. */
export async function watchCards(onChange: (cards: Card[]) => void): Promise<() => void> {
  if (!isDesktop) return () => undefined;
  const { listen } = await import('@tauri-apps/api/event');
  return listen<Card[]>('cards-changed', (event) => onChange(event.payload));
}

export async function scanCard(path: string): Promise<CardFile[]> {
  return (await core()).invoke<CardFile[]>('scan_card', { path });
}

/** The embedded thumbnail of a card photo, as JPEG bytes. Rejects when the file has none. */
export async function cardThumb(path: string): Promise<ArrayBuffer> {
  return (await core()).invoke<ArrayBuffer>('card_thumb', { path });
}

/** The photo for the album: the file itself, or the largest preview inside a RAW file (always JPEG). */
export async function cardPhoto(path: string): Promise<ArrayBuffer> {
  return (await core()).invoke<ArrayBuffer>('card_photo', { path });
}

/**
 * Saves an exported album. The Mac app writes it straight into Downloads and shows it in Finder;
 * the browser starts a normal download.
 */
export async function saveHtmlFile(filename: string, file: Blob): Promise<string> {
  if (isDesktop) {
    const { invoke } = await core();
    const path = await invoke<string>('save_to_downloads', new Uint8Array(await file.arrayBuffer()), {
      headers: { 'x-file-name': encodeURIComponent(filename) },
    });
    try {
      const { revealItemInDir } = await import('@tauri-apps/plugin-opener');
      await revealItemInDir(path);
    } catch {
      // Showing it in Finder is a nicety.
    }
    return path;
  }

  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return filename;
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
