export type NoteAttachment = { name: string; text: string };
export type NoteFile = { uri: string; name: string; mimeType: string; size?: number; file?: File };
export const MAX_NOTE_FILE_SIZE = 10 * 1024 * 1024;
export const MAX_NOTE_TEXT_LENGTH = 30000;

export function parseExtractedNotes(value: unknown): string {
  const text = value && typeof value === 'object' && 'text' in value ? value.text : undefined;
  if (typeof text !== 'string' || !text.trim()) throw new Error('No readable text was found. Try a clearer image or continue without notes.');
  if (text.length > MAX_NOTE_TEXT_LENGTH) throw new Error('These notes are too long. Upload a shorter section or continue without notes.');
  return text.trim();
}

export async function extractNotes(file: NoteFile, signal: AbortSignal): Promise<NoteAttachment> {
  if (file.size !== undefined && file.size > MAX_NOTE_FILE_SIZE) throw new Error('Choose a file smaller than 10 MB, or continue without notes.');
  const endpoint = process.env.EXPO_PUBLIC_NOTES_API_URL;
  if (!endpoint || !/^https:\/\//i.test(endpoint)) throw new Error('Notes processing is not connected. You can still generate a quiz without notes.');
  const body = new FormData();
  // Web provides a File; React Native FormData accepts a local URI descriptor.
  body.append('file', file.file || ({ uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob));
  const response = await fetch(endpoint, { method: 'POST', body, signal });
  if (!response.ok) throw new Error('Could not process these notes. Try again or continue without notes.');
  const raw = await response.text();
  if (raw.length > 200000) throw new Error('Notes processing returned too much content. Try a shorter section.');
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error('Could not read the processed notes. Try again or continue without notes.'); }
  return { name: file.name, text: parseExtractedNotes(value) };
}
