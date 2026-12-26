import { router } from 'expo-router';
import { Button, Card, Header, Label, ScreenContainer } from '@/components/ui-kit';
import { useLearningSummary } from '@/hooks/use-learning-summary';
const percent = (n:number,total:number) => total ? Math.round(100*n/total)+'%' : '—';
export default function Progress() {
  const { data,error,retry } = useLearningSummary();
  return <ScreenContainer><Header back={false} title="Learning progress" />
    {error ? <><Label>Could not load progress.</Label><Button title="Try again" onPress={retry} /></> : !data ? <Label>Loading progress…</Label> :
    <><Card><Label bold size={24}>Level {data.level} · {data.xp} XP</Label>
      <Label>{data.step-data.remaining} / {data.step} XP towards level {data.level+1}</Label>
      <Label>{data.streak}-day streak · Longest {data.longest} days</Label></Card>
    <Card><Label bold>{data.completed} completed quizzes</Label><Label>{data.answered} questions answered</Label>
      <Label>{data.correct} correct · {percent(data.correct,data.graded)} accuracy on graded responses</Label>
      {!data.completed && <Label muted>Complete a quiz to see your first result here.</Label>}</Card>
    {!!data.subjects.length && <Card><Label bold>Accuracy by subject</Label>{data.subjects.map(s => <Label key={s.name}>{s.name} · {percent(s.correct,s.answered)} ({s.correct}/{s.answered})</Label>)}</Card>}
    <Card><Label bold>Achievements</Label>{data.achievements.length ? data.achievements.map(a => <Label key={a}>✓ {a}</Label>) : <Label muted>Complete your first eligible quiz to earn First Steps.</Label>}</Card></>}
    <Button title="Quiz history" onPress={() => router.push('/history')} />
  </ScreenContainer>;
}
