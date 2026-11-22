import { Pressable, View } from 'react-native';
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
export function QuizResults({ quiz, answers, checked, timedOut, onRetry, onNew, onReview }: {
  quiz: Quiz; answers: Attempt['answers']; checked: Attempt['checked']; timedOut: boolean; onRetry: () => void; onNew: () => void; onReview: () => void;
}) {
  const { colors } = useApp();
  const result = attemptResults(quiz, answers, checked);
  return <ScreenContainer>
    <ResultsHeader title="Quiz Results" onBack={onNew} />
    <ScoreRing percentage={result.percentage} />
    <View style={{ alignItems: 'center', gap: 8 }}><Label bold size={28}>{result.percentage >= 80 ? 'Great work!' : 'Good effort!'}</Label><Label>You scored {result.correct} out of {result.total}.</Label>{timedOut && <Label muted>Time is up. Every question is included in your score.</Label>}</View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {[{ label: 'Correct', value: result.correct, symbol: '✓', color: '#26833E' }, { label: 'Wrong', value: result.wrong, symbol: '×', color: '#C4453D' }, { label: 'XP earned', value: result.xpEarned, symbol: '☆', color: palette.blue }].map(stat => <View key={stat.label} style={{ flex: 1, minWidth: 80, alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.card, paddingHorizontal: 8, paddingVertical: 14, gap: 4 }}><View accessible={false}><Label bold size={24}>{stat.symbol}</Label></View><Label size={12}>{stat.label}</Label><Label bold size={24}>{stat.value}</Label><View style={{ height: 3, width: 24, borderRadius: 2, backgroundColor: stat.color }} /></View>)}
    </View>
    {result.needsReview > 0 && <Label muted>Needs review: {result.needsReview}. These answers are included in the total and currently earn zero points.</Label>}
    <Label muted size={12}>XP rewards are not connected yet. This attempt and retries award no XP.</Label>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}><View style={{ flex: 1, minWidth: 130 }}><Button secondary title="Retry Quiz" onPress={onRetry} /></View><View style={{ flex: 1, minWidth: 130 }}><Button secondary title="New Quiz" onPress={onNew} /></View></View>
    <Button title="Review Answers" onPress={onReview} />
  </ScreenContainer>;
}
const reviewStatus = { correct: 'Correct', incorrect: 'Incorrect', 'needs-review': 'Needs review', unanswered: 'Not answered' };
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
        <Label>Your answer: {grade.response}</Label>
        <Label>{grade.expectedLabel}: {grade.expectedAnswer}</Label>
        <Label bold size={13}>Explanation</Label><Label>{question.explanation}</Label>
      </Card>;
    })}
  </ScreenContainer>;
}
