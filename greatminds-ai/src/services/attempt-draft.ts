import { readSecret, writeSecret } from './vault';
import type { Attempt } from '../logic/quiz-attempt';
import type { LearningAttempt } from '../types/learning-attempt';
export type Draft = Pick<Attempt,'index'|'elapsedMs'|'overlay'> & { values: string[] };
const writes = new Map<string,Promise<void>>();
function slot(id: string) { return 'gm.attempt.' + id; }
// Use two banks so a crash between secure-store writes leaves the last draft
// readable. Chunk sizes stay below historical Keychain value limits for UTF-8.
export function saveDraft(id: string, draft: Draft | null) {
  const key = slot(id);
  const next = (writes.get(key) || Promise.resolve()).catch(() => {}).then(async () => {
    const header = await readSecret(key);
    if (!draft) {
      await writeSecret(key,null);
      for (const bank of [0,1]) for (let i = 0; i < 24; i++) {
        if (!await readSecret(key + '.' + bank + '.' + i)) break;
        await writeSecret(key + '.' + bank + '.' + i,null);
      }
      return;
    }
    const bank = header?.startsWith('1.') ? 0 : 1;
    const chars = Array.from(JSON.stringify(draft));
    const count = Math.ceil(chars.length/360);
    if (count > 24) throw new Error('Draft is too large.');
    for (let i=0; i<count; i++) await writeSecret(key + '.' + bank + '.' + i,chars.slice(i*360,(i+1)*360).join(''));
    await writeSecret(key,bank + '.' + count);
  });
  writes.set(key,next);
  void next.finally(() => { if (writes.get(key) === next) writes.delete(key); }).catch(() => {});
  return next;
}
export async function loadDraft(saved: LearningAttempt): Promise<Draft | null> {
  await writes.get(slot(saved.attemptId))?.catch(() => {});
  const key = slot(saved.attemptId);
  const header = await readSecret(key);
  if (!header || !/^[01]\.\d{1,2}$/.test(header)) return null;
  const [bank,count] = header.split('.').map(Number);
  if (count<1 || count>24) return null;
  const parts = await Promise.all(Array.from({length:count},(_,i) => readSecret(key + '.' + bank + '.' + i)));
  if (parts.some(p => p === null)) return null;
  const d = JSON.parse(parts.join('')) as Draft;
  if (!Number.isInteger(d.index) || !saved.quiz.questions[d.index] || !Number.isFinite(d.elapsedMs)
    || !Array.isArray(d.values) || !d.values.every(v => typeof v === 'string')) return null;
  return d;
}
