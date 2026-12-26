import { useEffect, useReducer, useRef, useState } from 'react';
import { BackHandler, Modal, Pressable, View } from 'react-native';
import { usePreventRemove } from 'expo-router';
import { Button, Label, ProgressIndicator, ScreenContainer, TextField } from '@/components/ui-kit';
import { ScenarioOverlay } from '@/components/scenario-overlay';
import { QuizResults, QuizReview } from '@/components/quiz-results';
import { palette, useApp } from '@/state/app-state';
import { answerFor, checkedGrade, createAttempt, currentScenario, reduceAttempt, remainingSeconds, type Attempt, type AttemptAction } from '@/logic/quiz-attempt';
import { loadDraft, saveDraft, type Draft } from '@/services/attempt-draft';
import { checkAnswer, finishAttempt, retryAttempt } from '@/services/attempts';
import type { LearningAttempt } from '@/types/learning-attempt';
import { evaluateAnswer } from '@/services/quiz';
import { isTextQuestion, type Quiz } from '@/types/quiz';

type PlayerProps = { quiz: Quiz; onExit: () => void; saved?: LearningAttempt; onRestart?: (value: LearningAttempt) => void };
export function QuizPlayer(props: PlayerProps) {
  const [draft,setDraft] = useState<Draft | null>(null);
  const [ready,setReady] = useState(!props.saved || !!props.saved.completed);
  const saved = props.saved;
  useEffect(() => {
    let active = true;
    if (saved && !saved.completed) loadDraft(saved).then(value => { if (active) setDraft(value); })
      .catch(() => {}).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  },[saved]);
  return ready ? <Player {...props} draft={draft} /> : <ScreenContainer><Label>Restoring answers…</Label></ScreenContainer>;
}
function Player({ quiz, onExit, saved, onRestart, draft }: PlayerProps & { draft: Draft | null }) {
  const { colors, dark } = useApp();
  const [state, dispatch] = useReducer((state: Attempt, action: AttemptAction) => reduceAttempt(quiz, state, action), quiz, quiz => {
    const initial = createAttempt(quiz, Date.now());
    if (!saved) return initial;
    const first = quiz.questions.findIndex(q => !Object.hasOwn(saved.checked,q.id));
    const index = draft?.index ?? (first < 0 ? quiz.questions.length-1 : first);
    const q = quiz.questions[index];
    const scenario = quiz.scenarios.find(s => s.id === q.scenarioId);
    const overlay = draft ? draft.overlay : scenario ? { scenarioId: scenario.id, introduction: true } : null;
    return { ...initial, index, overlay, runningSince: saved.completed || overlay ? null : Date.now(),
      elapsedMs: saved.elapsed != null ? saved.elapsed*1000 : draft?.elapsedMs ?? 0, serverGraded: true,
      attempt: saved.number, phase: saved.completed ? 'results' : 'answering',
      answers: draft && !Object.hasOwn(saved.checked,q.id) ? { ...saved.answers,[q.id]:draft.values } : saved.answers,
      checked: saved.checked } as Attempt;
  });
  const [syncError,setSyncError] = useState('');
  const [draftError,setDraftError] = useState(false);
  const [retrySync,setRetrySync] = useState(0);
  const [receipt,setReceipt] = useState(saved?.completed ? saved : null);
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
    if (saved) {
      checkAnswer(saved.attemptId,q.id,checking.answers,controller.signal).then(grade => {
        if (mounted) { setSyncError(''); dispatch({ type:'server-grade', grade, questionId:q.id, now:Date.now() }); }
      }).catch(() => { if (mounted) setSyncError('Answer synchronization failed. Retry to confirm your mark.'); });
    } else void evaluateAnswer(quiz.id, attempt, q, checking.answers, controller.signal).then(evaluation => {
      if (mounted) dispatch({ type: 'evaluated', attempt, questionId: q.id, evaluation, now: Date.now() });
    });
    return () => { mounted = false; clearTimeout(timeout); controller.abort(); };
  }, [quiz.id, attempt, checking, q, saved, retrySync]);
  const elapsed = Math.floor(state.elapsedMs/1000);
  const elapsedBucket = Math.floor(elapsed/15);
  const elapsedRef = useRef(state.elapsedMs);
  useEffect(() => { elapsedRef.current = state.elapsedMs; },[state.elapsedMs]);
  useEffect(() => {
    if (!saved || saved.completed || receipt) return;
    const values = answerFor(answers,q.id);
    const timer = setTimeout(() => {
      saveDraft(saved.attemptId,{ index,overlay,elapsedMs:elapsedRef.current,values })
        .then(() => setDraftError(false)).catch(() => setDraftError(true));
    },250);
    return () => clearTimeout(timer);
  },[saved,receipt,index,overlay,answers,q.id,elapsedBucket]);
  useEffect(() => {
    if (!saved || phase !== 'results' || receipt) return;
    let active = true;
    finishAttempt(saved.attemptId,elapsed).then(value => {
      if (active) { setSyncError(''); setReceipt(value); void saveDraft(saved.attemptId,null).catch(() => {}); }
    }).catch(() => { if (active) setSyncError('Result synchronization failed. Retry to save your result.'); });
    return () => { active = false; };
  },[saved,phase,receipt,retrySync,elapsed]);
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

  if (phase === 'review') return <QuizReview quiz={receipt?.quiz ?? quiz} answers={receipt?.answers ?? answers} checked={receipt?.checked ?? checked} onBack={() => dispatch({ type: 'results', now: Date.now() })} />;
  if (phase === 'results') return <QuizResults savedMessage={saved ? receipt ? (receipt.levelReached ? 'Saved · You reached level '+receipt.levelReached+'!' : syncError || 'Saved to quiz history') : syncError || 'Saving result…' : undefined}
    elapsed={receipt?.elapsed} xp={receipt?.xp} onSync={syncError && !receipt ? () => {setSyncError('');setRetrySync(retrySync+1);} : undefined} retryDisabled={!!saved && !receipt}
     quiz={quiz} answers={answers} checked={checked} timedOut={remaining === 0} onRetry={() => { if (saved && onRestart) void retryAttempt(saved.attemptId).then(onRestart).catch(() => setSyncError('Could not start retry. Try again.')); else dispatch({type:'retry',now:Date.now()}); }} onNew={onExit} onReview={() => dispatch({ type: 'review', now: Date.now() })} />;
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
    {draftError && <Label>Local draft unavailable. Checked answers can be restored from history.</Label>}
    {!!syncError && <><Label>{syncError}</Label><Button secondary title="Retry synchronization" onPress={() => {setSyncError('');setRetrySync(retrySync+1);}} /></>}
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
    <Modal visible={quit} transparent animationType="fade" onRequestClose={cancelQuit}><View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#00000088' }}><View accessibilityViewIsModal style={{ backgroundColor: colors.card, padding: 24, borderRadius: 20, gap: 16 }}><Label bold size={22}>Quit this quiz?</Label><Label>{saved ? 'Your checked answers are available in quiz history.' : 'Your current attempt will be lost.'}</Label><Button title="Keep going" onPress={cancelQuit} /><Button secondary title="Quit Quiz" onPress={() => setLeaving(true)} /></View></View></Modal>
  </>;
}
