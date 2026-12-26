import { Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { QuizDropdown } from '@/components/quiz-dropdown';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Button, Card, Header, Label, ScreenContainer, TextField } from '@/components/ui-kit';
import { QuizPlayer } from '@/components/quiz-player';
import { generateAttempt, openAttempt } from '@/services/attempts';
import { topics, offerings, type Offering } from '@/services/catalogue';
import type { QuizTopic } from '@/types/curriculum';
import type { LearningAttempt } from '@/types/learning-attempt';
import { PrivateQuizSignIn, QuizGenerationInput } from '@/services/quiz';
import { Quiz } from '@/types/quiz';
import { quizPreview } from '@/data/quiz-preview';
import { useApp } from '@/state/app-state';
import { QuizNotes } from '@/components/quiz-notes';
import { QuizOptions } from '@/components/quiz-options';
import { NoteAttachment } from '@/services/notes';
import { practiceTargets, subjectTopics } from '@/data/learning';

export default function QuizScreen() {
  const { preferences, colors } = useApp();
  const params = useLocalSearchParams<{ subject?: string | string[]; attemptId?: string }>();
  const [catalogue,setCatalogue] = useState<Offering[]>([]);
  const [reviewed,setReviewed] = useState<QuizTopic[]>([]);
  const [loaded,setLoaded] = useState(false);
  const [catalogueError,setCatalogueError] = useState('');
  const [reload,setReload] = useState(0);
  const availableSubjects = [...new Set(catalogue.filter(c => c.pathway_name === (preferences.pathway ?? null)).map(c => c.subject_name))];
  const requestedSubject = Array.isArray(params.subject) ? params.subject[0] : params.subject;
  const [subject, setSubject] = useState(requestedSubject || preferences.subjects[0] || '');
  const [configuring, setConfiguring] = useState(false);
  const [difficulty, setDifficulty] = useState<QuizGenerationInput['difficulty']>('medium');
  const [questionType, setQuestionType] = useState<QuizGenerationInput['questionType']>('mixed');
  const [questionCount, setQuestionCount] = useState('10');
  const [notes, setNotes] = useState<NoteAttachment | null>(null);
  const [topic, setTopic] = useState('');
  const scenarioBased = true;
  const [customTopic, setCustomTopic] = useState('');
  const effectiveTopic = customTopic.trim() || topic.trim();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [loading, setLoading] = useState(false);
  const [signInUrl, setSignInUrl] = useState<string | null>(null);
  const [error, setError] = useState('');
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => { controller.current?.abort(); controller.current = null; }, []);
  const [active,setActive] = useState<LearningAttempt | null>(null);
  const [opening,setOpening] = useState(!!params.attemptId);
  useEffect(() => {
    let mounted = true;
    const level = preferences.academicLevelCode || '';
    Promise.all([offerings(level),topics(level)]).then(([rows,verified]) => {
      if (mounted) { setLoaded(true); setCatalogueError(''); setCatalogue(rows); setReviewed(verified);
        const available = rows.filter(row => row.pathway_name === (preferences.pathway ?? null));
        setSubject(previous => available.some(r => r.subject_name === previous) ? previous : available[0]?.subject_name || ''); }
    }).catch(() => { if (mounted) setCatalogueError('Could not load current subjects.'); });
    return () => { mounted = false; };
  }, [preferences.academicLevelCode,preferences.pathway,reload]);
  useEffect(() => {
    let mounted = true;
    if (params.attemptId) { openAttempt(params.attemptId).then(value => {
      if (mounted) setActive(value);
    }).catch(() => { if (mounted) setError('Could not reopen this attempt.'); }).finally(() => { if (mounted) setOpening(false); }); }
    return () => { mounted = false; };
  },[params.attemptId,reload]);
  const [edition,setEdition] = useState('');
  const versions = catalogue.filter(c => c.subject_name === subject && (c.pathway_name === (preferences.pathway ?? null)));
  const offering = versions.find(c => c.offering_id === edition) || versions.find(c => preferences.subjectIds.includes(c.offering_id)) || versions[0];
  const targets = reviewed.filter(t => t.offering_id === offering?.offering_id);
  const competency = targets.find(t => t.topic_name === effectiveTopic)?.outcomes.join(' ');
  const suggestedTopics = [...new Set([...targets.map(t => t.topic_name), ...practiceTargets.filter(([grade,name]) => grade === preferences.grade && name === subject).map(t => t[2]), ...(Object.hasOwn(subjectTopics,subject) ? subjectTopics[subject] : [])])];
  function changeSubject(value: string) {
    if (value === subject) return;
    setSubject(value); setTopic(''); setCustomTopic(''); setNotes(null); setError('');
  }
  async function start() {
    if (controller.current || !effectiveTopic || !offering) return;
    setLoading(true); setError(''); setSignInUrl(null);
    const request = new AbortController(); controller.current = request;
    const timeout = setTimeout(() => request.abort(), 60000);
    try {
      const result = await generateAttempt({ subject, topic: effectiveTopic, scenarioBased, difficulty, questionType, questionCount: Number(questionCount), ...(notes?.text.trim() ? { notes: notes.text } : {}) }, offering?.offering_id, request.signal);
      if (!request.signal.aborted) setActive(result);
    } catch (error) {
      if (controller.current === request && error instanceof PrivateQuizSignIn) setSignInUrl(error.browserUrl);
      if (controller.current === request) setError(request.signal.aborted ? 'Generation took too long. Please try again.' : error instanceof Error ? error.message : 'Could not generate quiz.');
    } finally {
      clearTimeout(timeout);
      if (controller.current === request) { controller.current = null; setLoading(false); }
    }
  }
  if (opening) return <ScreenContainer><Label>Opening your quiz…</Label></ScreenContainer>;
  if (active) return <QuizPlayer key={active.attemptId} quiz={active.quiz} saved={active} onRestart={setActive} onExit={() => { setActive(null); setConfiguring(false); }} />;
  if (quiz) return <QuizPlayer key={quiz.id} quiz={quiz} onExit={() => { setQuiz(null); setConfiguring(false); }} />;
  return <ScreenContainer>
    <Header title="Quiz" subtitle="Choose a subject and a topic to practise." />
    {(catalogueError || error && !configuring) ? <Card><Label>{catalogueError || error}</Label><Button secondary title="Retry" onPress={() => {setOpening(!!params.attemptId);setReload(reload+1);}} /></Card> : null}
    {loaded && !catalogueError && !availableSubjects.length && <Card><Label>No subjects are available for your current level this academic year.</Label><Button secondary title="Review educational level" onPress={() => router.push('/onboarding?step=0')} /></Card>}
    <Card>
      <QuizDropdown label="Subject"  options={availableSubjects} value={subject} onChange={changeSubject} disabled={loading} />
      {versions.length > 1 && <QuizDropdown label="Curriculum edition" options={versions.map(v => [v.edition,v.pathway_name].filter(Boolean).join(' · '))} value={[offering?.edition,offering?.pathway_name].filter(Boolean).join(' · ')} onChange={label => setEdition(versions.find(v => [v.edition,v.pathway_name].filter(Boolean).join(' · ') === label)!.offering_id)} />}
      <QuizDropdown label="Topic"  options={suggestedTopics} value={topic} onChange={value => { setTopic(value); setCustomTopic(''); }} disabled={loading} placeholder="Select a suggested topic" />
      <TextField label="Or enter a custom topic (optional)" placeholder="What would you like to practise?" value={customTopic} maxLength={200} editable={!loading} onChangeText={setCustomTopic} />
    </Card>
    <Label muted size={13}>{competency || 'General practice · Topic alignment has not been verified for this year.'}</Label>
    <QuizNotes key={subject} value={notes} onChange={setNotes} disabled={loading || configuring} />
    <Button title="GO" disabled={!effectiveTopic || !offering} onPress={() => { setError(''); setConfiguring(true); }} />
    <Modal visible={configuring} transparent animationType="slide" onRequestClose={() => { if (!loading) setConfiguring(false); }}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000066' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss quiz settings" disabled={loading} onPress={() => setConfiguring(false)} style={StyleSheet.absoluteFill} />
        <SafeAreaView edges={['bottom', 'left', 'right']} accessibilityViewIsModal style={{ maxHeight: '90%', width: '100%', maxWidth: 520, alignSelf: 'center', backgroundColor: colors.card, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, gap: 18 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Label bold size={22}>Quiz settings</Label><Pressable accessibilityRole="button" accessibilityLabel="Close quiz settings" disabled={loading} onPress={() => setConfiguring(false)} style={{ padding: 12 }}><Label>Close</Label></Pressable></View>
            <Label muted>{subject} · {effectiveTopic}</Label>
      <QuizOptions label="Difficulty" value={difficulty} onChange={setDifficulty} disabled={loading} options={[{ value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }]} />
      <QuizOptions label="Question type" value={questionType} onChange={setQuestionType} disabled={loading} options={[{ value: 'mixed', label: 'Mixed' }, { value: 'multiple-choice', label: 'Multiple Choice' }, { value: 'multiple-select', label: 'Multiple select' }, { value: 'true-false', label: 'True/False' }, { value: 'short-answer', label: 'Short Answer' }, { value: 'fill-in-the-blank', label: 'Fill in the Blank' }]} />
      <QuizOptions label="Number of questions" value={questionCount} onChange={setQuestionCount} disabled={loading} options={['5', '10', '15', '20'].map(value => ({ value, label: value }))} />
    <Button title={loading ? 'Generating your quiz…' : 'Generate Quiz'} disabled={loading || !effectiveTopic} onPress={start} />
    {error ? <Card><Label bold>Quiz unavailable</Label><Label>{error}</Label>{signInUrl ? <Button title="Open quiz in browser" onPress={() => {
      void Linking.openURL(signInUrl).catch(() => setError('Could not open the browser. Open your private Codespace port 3001 and visit /quiz.'));
    }} /> : <Button secondary title="Retry generation" disabled={loading} onPress={start} />}</Card> : null}
    {__DEV__ && <Button secondary title="Development preview (fixed Science sample)" disabled={loading} onPress={() => setQuiz(quizPreview(scenarioBased))} />}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
    <Label muted size={13}>AI explanations support your learning. Check important facts with your teacher or learning materials.</Label>
  </ScreenContainer>;
}
