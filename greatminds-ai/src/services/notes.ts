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
  if (!file.uri?.trim() || !file.name?.trim() || file.size === 0 || file.file?.size === 0) {
    throw new Error('The selected file is empty or missing. Choose another file or continue without notes.');
  }
  const supportedType = /^image\/(jpeg|png|webp|gif|heic|heif|bmp|tiff)$/i.test(file.mimeType)
    || ['application/pdf', 'text/plain', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(file.mimeType);
  const knownExtension = /\.(jpe?g|png|webp|gif|heic|heif|bmp|tiff?|pdf|txt|docx)$/i.test(file.name);
  if (!supportedType && !(file.mimeType === 'application/octet-stream' && knownExtension)) {
    throw new Error('Choose an image, PDF, TXT or DOCX file, or continue without notes.');
  }
  const measured = file.file?.size ?? file.size;
  if (!Number.isSafeInteger(measured) || Number(measured) <= 0) throw new Error('Could not verify this file size. Choose another file or continue without notes.');
  if (Math.max(file.size ?? 0, file.file?.size ?? 0) > MAX_NOTE_FILE_SIZE) throw new Error('Choose a file smaller than 10 MB, or continue without notes.');
  const endpoint = process.env.EXPO_PUBLIC_NOTES_API_URL;
  if (!endpoint || !/^https:\/\//i.test(endpoint)) throw new Error('Notes processing is not connected. You can still generate a quiz without notes.');
  const body = new FormData();
  // Web provides a File; React Native FormData accepts a local URI descriptor.
  const extension = file.name.match(/\.([a-z0-9]{1,5})$/i)?.[1] || 'bin';
  const uploadName = 'learning-notes.' + extension.toLowerCase();
  if (file.file) body.append('file', file.file, uploadName);
  else body.append('file', { uri: file.uri, name: uploadName, type: file.mimeType } as unknown as Blob);
  const response = await fetch(endpoint, { method: 'POST', body, signal });
  if (!response.ok) throw new Error('Could not process these notes. Try again or continue without notes.');
  const raw = await response.text();
  if (raw.length > 200000) throw new Error('Notes processing returned too much content. Try a shorter section.');
  let value: unknown;
  try { value = JSON.parse(raw); } catch { throw new Error('Could not read the processed notes. Try again or continue without notes.'); }
  return { name: file.name, text: parseExtractedNotes(value) };
}
