import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Button, Card, Label, TextField } from '@/components/ui-kit';
import { extractNotes, MAX_NOTE_TEXT_LENGTH, NoteAttachment, NoteFile } from '@/services/notes';

export function QuizNotes({ value, onChange, disabled }: { value: NoteAttachment | null; onChange: (value: NoteAttachment | null) => void; disabled: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (disabled) request.current?.abort(); }, [disabled]);
  async function attach(source: 'camera' | 'upload') {
    if (busy || disabled) return;
    if (!process.env.EXPO_PUBLIC_NOTES_API_URL) { setError('Notes processing is not connected. Continue without notes.'); return; }
    const controller = new AbortController();
    request.current = controller; setBusy(true); setError('');
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let timedOut = false;
    try {
      let file: NoteFile;
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (controller.signal.aborted) return;
        if (!permission.granted) throw new Error('Camera access was not granted. Upload a file instead, or continue without notes.');
        const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
        if (result.canceled || controller.signal.aborted) return;
        const asset = result.assets?.[0];
        if (!asset?.uri) throw new Error('The selected file is unavailable. Choose another or continue without notes.');
        file = { uri: asset.uri, name: asset.fileName || 'captured-notes.jpg', mimeType: asset.mimeType || 'image/jpeg', size: asset.fileSize, file: asset.file };
      } else {
        const result = await DocumentPicker.getDocumentAsync({ type: ['image/*', 'application/pdf', 'text/plain', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], multiple: false, copyToCacheDirectory: true });
        if (result.canceled || controller.signal.aborted) return;
        const asset = result.assets?.[0];
        if (!asset?.uri) throw new Error('The selected file is unavailable. Choose another or continue without notes.');
        file = { uri: asset.uri, name: asset.name, mimeType: asset.mimeType || 'application/octet-stream', size: asset.size, file: asset.file };
      }
      timeout = setTimeout(() => { timedOut = true; controller.abort(); }, 60000);
      const notes = await extractNotes(file, controller.signal);
      if (!controller.signal.aborted) onChange(notes);
    } catch (error) {
      if (request.current !== controller) return;
      if (!controller.signal.aborted) setError(error instanceof Error ? error.message : 'Notes could not be processed. Continue without notes or try again.');
      else if (timedOut) setError('Notes processing stopped. Try again or generate without notes.');
    } finally {
      clearTimeout(timeout); if (request.current === controller) setBusy(false);
    }
  }
  function remove() { request.current?.abort(); onChange(null); setError(''); }
  return <Card>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}><Label bold size={17}>Notes</Label><Label muted size={13}>Optional</Label></View>
    <Label muted size={13}>{process.env.EXPO_PUBLIC_NOTES_API_URL ? 'Add learning material, or continue without notes.' : 'Notes processing is not connected. You can continue without notes.'}</Label>
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}><View style={{ flex: 1, minWidth: 130 }}><Button secondary title="Capture Notes" disabled={disabled || busy} onPress={() => attach('camera')} /></View><View style={{ flex: 1, minWidth: 130 }}><Button secondary title="Upload Notes" disabled={disabled || busy} onPress={() => attach('upload')} /></View></View>
    {busy && <><Label muted size={13}>Opening or processing notes… You can still generate without waiting.</Label><Button secondary title="Cancel adding notes" onPress={() => { request.current?.abort(); setBusy(false); }} /></>}
    {value && <><Label bold size={13}>{value.name}</Label><TextField label="Review extracted notes" multiline style={{ minHeight: 120, maxHeight: 200, textAlignVertical: 'top', paddingVertical: 12 }} value={value.text} editable={!disabled && !busy} maxLength={MAX_NOTE_TEXT_LENGTH} onChangeText={text => onChange({ ...value, text })} /><Button secondary title="Remove notes" disabled={disabled} onPress={remove} /></>}
    {error ? <Label muted size={13}>{error}</Label> : null}
    <Label muted size={12}>Images, PDF, TXT or DOCX · Up to 10 MB. Selected files go to the notes processor. Review the text and remove personal details before generating a quiz.</Label>
  </Card>;
}
