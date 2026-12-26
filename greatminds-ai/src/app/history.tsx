import { useCallback, useState } from 'react';
import { router } from 'expo-router';
import { Button, Card, Header, Label, ScreenContainer } from '@/components/ui-kit';
import { learnerData } from '@/services/account';

import { historyPagePath, historyPageSize, type HistoryCursor, type HistoryFilter } from '@/logic/history-page';
import { useFocusedResource } from '@/hooks/use-focused-resource';

type Row = { id:string; started_at:string; completed_at:string|null; subject:string; topic:string; awarded_marks:number; maximum_marks:number; xp:number; pending:number };
export default function History() {
  const [pages, setPages] = useState<HistoryCursor[]>([]);
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const cursor = pages.at(-1);
  const { data, loading, error, retry } = useFocusedResource(useCallback((): Promise<Row[]> =>
    learnerData(historyPagePath(filter, cursor)), [filter, cursor]));
  const rows = (data || []).slice(0, historyPageSize);
  const last = rows.at(-1);
  return <ScreenContainer><Header title="Quiz history" subtitle="Review a result or resume an unfinished quiz." />
    {(['all','completed','open'] as const).map((f,i) => <Button key={f} secondary={f !== filter} title={['All attempts','Completed','In progress'][i]} onPress={() => { setFilter(f); setPages([]); }} />)}
    {loading ? <Label>Loading quizzes…</Label> : error ? <><Label>Could not load history.</Label><Button title="Try again" onPress={retry} /></> :
      <>{!rows.length && <Label>No quizzes in this view yet.</Label>}{rows.map(r => <Card key={r.id}>
        <Label bold>{r.subject} · {r.topic}</Label><Label muted>{new Date(r.completed_at || r.started_at).toLocaleString()}</Label>
        <Label>{r.completed_at ? r.pending ? 'Provisional result · Review pending' : r.awarded_marks+' / '+r.maximum_marks+' marks · '+r.xp+' XP' : 'In progress'}</Label>
        <Button secondary title={r.completed_at ? 'Open results' : 'Resume quiz'} onPress={() => router.push({ pathname:'/quiz', params:{ attemptId:r.id } })} />
      </Card>)}{last && (data?.length ?? 0) > historyPageSize && <Button secondary title="Show older attempts"
        onPress={() => setPages([...pages, { started_at: last.started_at, id: last.id }])} />}</>}
    {!!pages.length && <Button secondary title="Show newer attempts" onPress={() => setPages(pages.slice(0, -1))} />}
    <Button title="New Quiz" onPress={() => router.push('/quiz')} /></ScreenContainer>;
}
