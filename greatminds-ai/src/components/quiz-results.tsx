import { Pressable, Text, View } from 'react-native';
import { Button, Card, Label, ScreenContainer } from './ui-kit';
import { palette, useApp } from '@/state/app-state';
import { attemptGrades, attemptResults, type Attempt } from '@/logic/quiz-attempt';
import type { Quiz } from '@/types/quiz';

function ResultsHeader({ title, onBack }: { title: string; onBack: () => void }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Pressable accessibilityRole="button" accessibilityLabel={title === 'Review Answers' ? 'Back to quiz results' : 'Back to quiz creation'} onPress={onBack} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}><Label size={28}>‹</Label></Pressable><View style={{ flex: 1 }}><Label bold size={24}>{title}</Label></View></View>;
}
function ScoreRing({ percentage }: { percentage: number }) {
  const { colors } = useApp();
  // Native View segments keep the circular indicator portable without a new graphics dependency.
  return <View accessible accessibilityRole="progressbar" accessibilityLabel="Quiz score" accessibilityValue={{ min: 0, max: 100, now: percentage, text: `${percentage}%` }} style={{ width: 200, height: 200, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', width: 200, height: 200 }}>
      {Array.from({ length: 120 }, (_, i) => <View key={i} style={{ position: 'absolute', left: 97.5, top: 8, width: 5, height: 14, borderRadius: 3, backgroundColor: i / 120 * 100 < percentage ? palette.blue : colors.border, transform: [{ translateY: 85 }, { rotate: `${i * 3}deg` }, { translateY: -85 }] }} />)}
    </View>
    <Label bold size={38}>{percentage}%</Label>
  </View>;
}
export function QuizResults({ quiz, answers, checked, timedOut, elapsed, xp, savedMessage, onSync, retryDisabled, onRetry, onNew, onReview }: {
  elapsed?: number | null; xp?: number; savedMessage?: string; onSync?: () => void; retryDisabled?: boolean;
  quiz: Quiz; answers: Attempt['answers']; checked: Attempt['checked']; timedOut: boolean; onRetry: () => void; onNew: () => void; onReview: () => void;
}) {
  const { colors } = useApp();
  const result = attemptResults(quiz, answers, checked);
  return <ScreenContainer>
    <ResultsHeader title="Quiz Results" onBack={onNew} />
    {result.gradedMarks > 0 ? <ScoreRing percentage={result.percentage} /> : <Label bold size={28}>Score pending</Label>}
    <View style={{ alignItems: 'center', gap: 8 }}><Label bold size={28}>{result.needsReview ? 'Provisional result' : result.percentage >= 80 ? 'Great work!' : 'Good effort!'}</Label><Label>{result.gradedMarks > 0 ? `You scored ${result.marksAwarded} out of ${result.gradedMarks}.` : 'Your score will be available after review.'}</Label>{timedOut && <Label muted>Time is up.</Label>}</View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {[{ label: 'Correct', value: result.correct, symbol: '✓', color: '#26833E' }, { label: 'Wrong', value: result.wrong, symbol: '×', color: '#C4453D' }, { label: 'XP earned', value: xp ?? (savedMessage ? '—' : result.xpEarned), symbol: '☆', color: palette.blue }].map(stat => <View key={stat.label} style={{ flex: 1, minWidth: 80, alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.card, paddingHorizontal: 8, paddingVertical: 14, gap: 4 }}><View accessible={false}><Label bold size={24}>{stat.symbol}</Label></View><Label size={12}>{stat.label}</Label><Label bold size={24}>{stat.value}</Label><View style={{ height: 3, width: 24, borderRadius: 2, backgroundColor: stat.color }} /></View>)}
    </View>
    {elapsed != null && <Label muted>Time taken · {Math.floor(elapsed / 60)}m {elapsed % 60}s</Label>}
    {result.partial > 0 && <Label>Partially correct: {result.partial}</Label>}
    {result.needsReview > 0 && <Label muted>Awaiting review: {result.needsReview}. The provisional score excludes {result.pendingMarks} pending marks.</Label>}
    <Label muted size={12}>{savedMessage || 'Development practice · No XP awarded.'}</Label>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}><View style={{ flex: 1, minWidth: 130 }}><Button secondary title="Retry Quiz" disabled={retryDisabled} onPress={onRetry} /></View><View style={{ flex: 1, minWidth: 130 }}><Button secondary title="New Quiz" onPress={onNew} /></View></View>
    {onSync && <Button secondary title="Retry synchronization" onPress={onSync} />}
    <Button title="Review Answers" onPress={onReview} />
  </ScreenContainer>;
}
const reviewStatus = { partial: 'Partially correct', correct: 'Correct', incorrect: 'Incorrect', 'needs-review': 'Needs review', unanswered: 'Not answered' };
export function QuizReview({ quiz, answers, checked, onBack }: {
  quiz: Quiz; answers: Attempt['answers']; checked: Attempt['checked']; onBack: () => void;
}) {
  const grades = attemptGrades(quiz, answers, checked);
  return <ScreenContainer footer={<Button title="Back to results" onPress={onBack} />}>
    <ResultsHeader title="Review Answers" onBack={onBack} />
    {quiz.questions.map((question, index) => {
      const scenario = quiz.scenarios.find(s => s.id === question.scenarioId);
      const grade = grades[index];
      return <Card key={question.id}>
        <Label bold>Question {index + 1} · {reviewStatus[grade.status]}</Label>
        <Label bold>{question.prompt}</Label>
        {scenario && <><Label muted size={13}>{scenario.title}</Label><Label size={13}>{scenario.description}</Label></>}
        <Label>{grade.requiresReview ? 'Marks pending' : `${grade.marksAwarded} / ${grade.maximumMarks} marks`}</Label>
        <Label>{grade.feedback}</Label>
        {question.choices.map((choice, position) => <Label key={choice.id}>{String.fromCharCode(65 + position)}. {choice.text}</Label>)}
        <Label>Your answer: <Text>{grade.response}</Text></Label>
        <Label>{grade.expectedLabel}: {grade.expectedAnswer}</Label>
        <Label bold size={13}>Explanation</Label><Label>{grade.explanation}</Label>
      </Card>;
    })}
  </ScreenContainer>;
}
