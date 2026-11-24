import { Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { QuizDropdown } from '@/components/quiz-dropdown';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Button, Card, Header, Label, ScreenContainer, TextField } from '@/components/ui-kit';
import { QuizPlayer } from '@/components/quiz-player';
import { generateQuiz, PrivateQuizSignIn, QuizGenerationInput } from '@/services/quiz';
import { Quiz } from '@/types/quiz';
import { quizPreview } from '@/data/quiz-preview';
import { useApp } from '@/state/app-state';
import { QuizNotes } from '@/components/quiz-notes';
import { QuizOptions } from '@/components/quiz-options';
import { NoteAttachment } from '@/services/notes';
import { subjectsForProfile, practiceTargets, subjectTopics } from '@/data/learning';

export default function QuizScreen() {
  const { preferences, colors } = useApp();
  const params = useLocalSearchParams<{ subject?: string | string[] }>();
  const availableSubjects = subjectsForProfile(preferences);
  const requestedSubject = Array.isArray(params.subject) ? params.subject[0] : params.subject;
  const [subject, setSubject] = useState(requestedSubject && availableSubjects.includes(requestedSubject) ? requestedSubject : preferences.subjects.find(name => availableSubjects.includes(name)) || availableSubjects[0]);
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
  const targets = practiceTargets.filter(([grade, name]) => grade === preferences.grade && name === subject);
  const competency = targets.find(([, , name]) => name === effectiveTopic)?.[3];
  const suggestedTopics = targets.length ? targets.map(([, , name]) => name) : Object.hasOwn(subjectTopics, subject) ? subjectTopics[subject] : [];
  function changeSubject(value: string) {
    if (value === subject) return;
    setSubject(value); setTopic(''); setCustomTopic(''); setNotes(null); setError('');
  }
  async function start() {
    if (controller.current || !effectiveTopic) return;
    setLoading(true); setError(''); setSignInUrl(null);
    const request = new AbortController(); controller.current = request;
    const timeout = setTimeout(() => request.abort(), 60000);
    try {
      const result = await generateQuiz({ subject, topic: effectiveTopic, grade: preferences.grade || preferences.level, level: preferences.level || undefined, pathway: preferences.pathway, competency, curriculum: competency ? 'Zambia CBC' : 'General practice', scenarioBased, difficulty, questionType, questionCount: Number(questionCount), ...(notes?.text.trim() ? { notes: notes.text } : {}) }, request.signal);
      if (!request.signal.aborted) setQuiz(result);
    } catch (error) {
      if (controller.current === request && error instanceof PrivateQuizSignIn) setSignInUrl(error.browserUrl);
      if (controller.current === request) setError(request.signal.aborted ? 'Generation took too long. Please try again.' : error instanceof Error ? error.message : 'Could not generate quiz.');
    } finally {
      clearTimeout(timeout);
      if (controller.current === request) { controller.current = null; setLoading(false); }
    }
  }
  if (quiz) return <QuizPlayer key={quiz.id} quiz={quiz} onExit={() => { setQuiz(null); setConfiguring(false); }} />;
  return <ScreenContainer>
    <Header title="Quiz" subtitle="Choose a subject and a topic to practise." />
    <Card>
      <QuizDropdown label="Subject" options={availableSubjects} value={subject} onChange={changeSubject} disabled={loading} />
      <QuizDropdown label="Topic" options={suggestedTopics} value={topic} onChange={value => { setTopic(value); setCustomTopic(''); }} disabled={loading} placeholder="Select a suggested topic" />
      <TextField label="Or enter a custom topic (optional)" placeholder="What would you like to practise?" value={customTopic} maxLength={200} editable={!loading} onChangeText={setCustomTopic} />
    </Card>
    <Label muted size={13}>{competency || 'General practice · Topic alignment has not been verified for this year.'}</Label>
    <QuizNotes key={subject} value={notes} onChange={setNotes} disabled={loading || configuring} />
    <Button title="GO" disabled={!effectiveTopic} onPress={() => { setError(''); setConfiguring(true); }} />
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
