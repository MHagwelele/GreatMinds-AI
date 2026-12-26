import { useState } from 'react';
import { Button, Card, ChoiceCard, Header, Label, ScreenContainer } from '@/components/ui-kit';
import { quizPreview } from '@/data/quiz-preview';

export function DevelopmentPreview({ onExit }: { onExit: () => void }) {
  const [sample] = useState(() => quizPreview(true));
  const [started, setStarted] = useState(false);
  const [answer, setAnswer] = useState('');
  const [checked, setChecked] = useState(false);
  const question = sample.questions[0];
  return <ScreenContainer>
    <Header back={false} title="Development preview" subtitle="Local Science sample · progress lasts only while this preview is open." />
    <Card><Label bold>{sample.scenarios[0].title}</Label><Label>{sample.scenarios[0].description}</Label></Card>
    {started ? <><Label bold>{question.prompt}</Label>
      {question.choices.map(choice => <ChoiceCard key={choice.id} title={choice.text} selected={answer === choice.id}
        onPress={() => { setAnswer(choice.id); setChecked(false); }} />)}
      <Button title="Check answer" disabled={!answer} onPress={() => setChecked(true)} />
      {checked && <Card><Label bold>{question.correctAnswers.includes(answer) ? 'Correct' : 'Try again'}</Label><Label>{question.explanation}</Label></Card>}
    </> : <Button title="Try sample question" onPress={() => setStarted(true)} />}
    <Button secondary title="Exit preview" onPress={onExit} />
  </ScreenContainer>;
}
