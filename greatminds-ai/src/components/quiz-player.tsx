import { useEffect, useReducer, useRef, useState } from 'react';
import { BackHandler, Modal, Pressable, View } from 'react-native';
import { usePreventRemove } from 'expo-router';
import { Button, Label, ProgressIndicator, ScreenContainer, TextField } from '@/components/ui-kit';
import { ScenarioOverlay } from '@/components/scenario-overlay';
import { QuizResults, QuizReview } from '@/components/quiz-results';
import { palette, useApp } from '@/state/app-state';
import { answerFor, checkedGrade, createAttempt, currentScenario, reduceAttempt, remainingSeconds, type Attempt, type AttemptAction } from '@/logic/quiz-attempt';
import { evaluateAnswer } from '@/services/quiz';
import { isTextQuestion, type Quiz } from '@/types/quiz';

export function QuizPlayer({ quiz, onExit }: { quiz: Quiz; onExit: () => void }) {
  const { colors, dark } = useApp();
  const [state, dispatch] = useReducer((state: Attempt, action: AttemptAction) => reduceAttempt(quiz, state, action), quiz, quiz => createAttempt(quiz, Date.now()));
  const [leaving, setLeaving] = useState(false);
  const pending = useRef<(() => void) | null>(null);
  const { index, answers, checked, overlay, quit, phase } = state;
  const q = quiz.questions[index];
  const scenario = currentScenario(quiz, state);
  const overlayScenario = quiz.scenarios.find(s => s.id === overlay?.scenarioId);
  const remaining = remainingSeconds(quiz, state);
  const selected = answerFor(answers, q.id);
  const grade = checkedGrade(checked, q.id);
  const submitted = !!grade;
  const { checking, attempt } = state;
  useEffect(() => {
    if (!checking) return;
    const controller = new AbortController();
    let mounted = true;
    const timeout = setTimeout(() => controller.abort(), 25000);
    void evaluateAnswer(quiz.id, attempt, q, checking.answers, controller.signal).then(evaluation => {
      clearTimeout(timeout);
      if (mounted) dispatch({ type: 'evaluated', attempt, questionId: q.id, evaluation, now: Date.now() });
    });
    return () => { mounted = false; clearTimeout(timeout); controller.abort(); };
  }, [quiz.id, attempt, checking, q]);
  const partial = grade?.isPartiallyCorrect;
  const correct = grade?.status === 'correct';
  const needsReview = grade?.status === 'needs-review';
  usePreventRemove(phase === 'answering' && !leaving, ({ repeat }) => { pending.current = repeat; dispatch({ type: 'quit', now: Date.now() }); });
  useEffect(() => {
    if (!leaving) return;
    if (pending.current) pending.current();
    else onExit();
  }, [leaving, onExit]);
  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phase === 'review') { dispatch({ type: 'results', now: Date.now() }); return true; }
      if (phase === 'results') { onExit(); return true; }
      dispatch({ type: 'quit', now: Date.now() }); return true;
    });
    return () => handler.remove();
  }, [phase, onExit]);
  useEffect(() => {
    if (checking || overlay || quit || phase !== 'answering') return;
    const timer = setInterval(() => dispatch({ type: 'tick', now: Date.now() }), 200);
    return () => clearInterval(timer);
  }, [checking, overlay, quit, phase]);

  if (phase === 'review') return <QuizReview quiz={quiz} answers={answers} checked={checked} onBack={() => dispatch({ type: 'results', now: Date.now() })} />;
  if (phase === 'results') return <QuizResults quiz={quiz} answers={answers} checked={checked} timedOut={remaining === 0} onRetry={() => dispatch({ type: 'retry', now: Date.now() })} onNew={onExit} onReview={() => dispatch({ type: 'review', now: Date.now() })} />;
  function cancelQuit() { pending.current = null; dispatch({ type: 'cancel-quit', now: Date.now() }); }
  const successColor = dark ? '#81D995' : '#236B35';
  const errorColor = dark ? '#FFB4AB' : '#B3261E';
  return <><ScreenContainer key={q.id} footer={<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}><View style={{ flex: 1, minWidth: 90 }}><Button secondary title="Quit" onPress={() => dispatch({ type: 'quit', now: Date.now() })} /></View><View style={{ flex: 2, minWidth: 150 }}><Button title={checking ? 'Checking answer...' : submitted ? index === quiz.questions.length - 1 ? 'See results' : 'Next' : 'Check Answer'} disabled={!!checking || !selected.some(a => a.trim())} onPress={() => dispatch({ type: submitted ? 'next' : 'check', questionId: q.id, now: Date.now() })} /></View></View>}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Pressable accessibilityRole="button" disabled={!!checking && index > 0} accessibilityLabel={index ? 'Previous question' : 'Back, quit quiz'} onPress={() => dispatch({ type: index ? 'previous' : 'quit', questionId: q.id, now: Date.now() })} style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}><Label size={28}>‹</Label></Pressable>
      <View style={{ flex: 1 }}><Label bold size={17}>{quiz.title}</Label></View>
      <Label bold size={13}>{index + 1}/{quiz.questions.length}</Label>
    </View>
    {/* The shared track grows to fill a row. Bound it on the quiz's vertical axis. */}
    <View style={{ height: 6 }}>
      <ProgressIndicator step={index + 1} total={quiz.questions.length} />
    </View>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
      {scenario ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 150 }}><Pressable accessibilityRole="button" accessibilityLabel="Read scenario again" onPress={() => dispatch({ type: 'open-scenario', now: Date.now() })} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: palette.blue, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF' }} /></Pressable><View style={{ flex: 1 }}><Label muted size={12}>Read scenario</Label></View></View> : <Label muted size={13}>{Object.keys(checked).length} checked</Label>}
      <View accessible accessibilityLabel={`Time remaining ${Math.floor(remaining / 60)} minutes ${remaining % 60} seconds`}><Label bold>{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</Label></View>
    </View>
    <Label bold size={22}>{q.prompt}</Label>
    {q.type === 'multiple-select' && <Label muted>Select all that apply.</Label>}
    {isTextQuestion(q.type) ? <TextField label="Your answer" value={selected[0] || ''} editable={!submitted && !checking} maxLength={2000} onChangeText={value => dispatch({ type: 'answer', questionId: q.id, answers: [value], now: Date.now() })} /> : q.choices.map((choice, i) => {
      const chosen = selected.includes(choice.id);
      const feedback = grade?.choices[choice.id];
      const right = feedback === 'correct-selected' || feedback === 'correct-unselected';
      const wrong = feedback === 'incorrect-selected';
      const feedbackLabel = feedback === 'correct-selected' ? 'Correct · selected'
        : feedback === 'correct-unselected' ? 'Correct · missed'
        : wrong ? 'Incorrect · selected' : undefined;
      return <Pressable key={choice.id} accessibilityRole={q.type === 'multiple-select' ? 'checkbox' : 'radio'} accessibilityLabel={`${choice.text}${feedbackLabel ? ', ' + feedbackLabel.replace(' · ', ', ') : ''}`} accessibilityState={{ checked: chosen, disabled: submitted }} disabled={submitted} onPress={() => dispatch({ type: 'answer', questionId: q.id, answers: q.type === 'multiple-select' ? chosen ? selected.filter(id => id !== choice.id) : [...selected, choice.id] : [choice.id], now: Date.now() })} style={{ minHeight: 56, padding: 14, borderWidth: 1, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: right ? dark ? '#193C26' : '#E7F3E8' : wrong ? dark ? '#482523' : '#FCEDEA' : chosen ? colors.selected : colors.card, borderColor: right ? successColor : wrong ? errorColor : chosen ? palette.blue : colors.border }}>
        <Label bold size={15}>{feedback === 'correct-unselected' ? '○' : right ? '✓' : wrong ? '×' : chosen ? '●' : '○'}</Label><View style={{ flex: 1 }}><Label>{String.fromCharCode(65 + i)}. {choice.text}</Label>{feedbackLabel && <Label bold size={13}>{feedbackLabel}</Label>}</View>
      </Pressable>;
    })}
    {grade && <View accessibilityLiveRegion="polite" style={{
      padding: 18, borderRadius: 18, gap: 10, borderWidth: 1,
      borderColor: correct ? successColor : partial ? palette.blue : needsReview ? colors.border : errorColor,
      backgroundColor: correct ? dark ? '#193C26' : '#E7F3E8'
        : needsReview || partial ? colors.card : dark ? '#482523' : '#FCEDEA',
    }}>
      <Label bold size={20}>{correct ? '✓ Correct!' : partial ? 'Partially correct' : needsReview ? 'Needs review' : '× Incorrect — keep learning'}</Label>
      {!needsReview && <Label>{grade.marksAwarded} / {grade.maximumMarks} marks</Label>}
      <Label>{grade.feedback}</Label>
      <Label>{grade.expectedLabel}: {grade.expectedAnswer}</Label>
      <Label bold size={13}>Explanation</Label><Label>{grade.explanation}</Label>
    </View>}
    </ScreenContainer>
    {overlay && overlayScenario && <ScenarioOverlay key={`${overlay.scenarioId}-${overlay.introduction}`} scenario={overlayScenario} introduction={overlay.introduction} onClose={() => dispatch({ type: 'close-scenario', now: Date.now() })} />}
    <Modal visible={quit} transparent animationType="fade" onRequestClose={cancelQuit}><View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#00000088' }}><View accessibilityViewIsModal style={{ backgroundColor: colors.card, padding: 24, borderRadius: 20, gap: 16 }}><Label bold size={22}>Quit this quiz?</Label><Label>Your current attempt will be lost.</Label><Button title="Keep going" onPress={cancelQuit} /><Button secondary title="Quit Quiz" onPress={() => setLeaving(true)} /></View></View></Modal>
  </>;
}
