import { View, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Card, ChoiceCard, Header, Label, ProgressIndicator, ScreenContainer } from '@/components/ui-kit';
import { useApp } from '@/state/app-state';
import { QuizDropdown } from '@/components/quiz-dropdown';
import { subjectsForProfile, pathwaySubjects, subjects, subjectIcons as icons, gradesForLevel } from '@/data/learning';
export default function Onboarding() {
  const {
    step: raw
  } = useLocalSearchParams<{
    step: string;
  }>();
  const step = Math.max(0, Math.min(5, Number.parseInt(raw || '0', 10) || 0));
  const {
    preferences: p,
    setPreferences
  } = useApp();
  const grades = gradesForLevel(p.level);
  const titles = ['What is your education level?', 'Which year are you in?', 'What brings you here?', 'Which subjects do you study?', 'How do you like to learn?', 'Your learning space is ready'];
  const subtitles = ['Let’s find the right starting point.', 'Choose your current grade or year.', 'Choose one or more goals. You can change them later.', 'Pick at least one favorite or main subject.', 'Optional: choose the tools you are interested in.', 'Here’s what you chose. Your study tools will grow with you.'];
  const options = step === 0 ? ['Primary School', 'Ordinary Secondary', 'Advanced Secondary', 'University / College'] : step === 1 ? grades : step === 2 ? ['Prepare for exams', 'Improve my grades', 'Understand difficult topics', 'Build better study habits'] : step === 3 ? subjectsForProfile(p) : ['Quizzes', 'Flashcards', 'AI Tutor', 'Study Plan', 'Notes Capture'];
  const key = step === 2 ? 'goals' : step === 3 ? 'subjects' : 'tools';
  const valid = step === 0 ? !!p.level : step === 1 ? !!p.grade : step === 2 ? !!p.goals.length : step === 3 ? !!p.subjects.length : true;
  function select(value: string) {
    if (step === 0) setPreferences({
      ...p,
      level: value,
      grade: p.level === value ? p.grade : '',
      subjects: p.level === value ? p.subjects : [],
      pathway: value === 'Ordinary Secondary' ? p.pathway || 'Natural Sciences' : undefined
    });else if (step === 1) setPreferences({
      ...p,
      grade: value, subjects: p.subjects.filter(name => subjectsForProfile({ ...p, grade: value }).includes(name))
    });else setPreferences({
      ...p,
      [key]: p[key].includes(value) ? p[key].filter(v => v !== value) : [...p[key], value]
    });
  }
  return <ScreenContainer footer={<><Button disabled={!valid} title={step === 5 ? 'Continue to account options' : 'Continue'} onPress={() => step === 5 ? router.push('/auth?mode=signup') : router.push(`/onboarding?step=${step + 1}`)} />{step === 4 && <Button secondary title="Skip for now" onPress={() => router.push('/onboarding?step=5')} />}</>}><View style={{
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16
    }}><Pressable accessibilityLabel="Previous step" accessibilityRole="button" onPress={() => router.canGoBack() ? router.back() : router.replace('/welcome')} style={{
        minWidth: 44,
        minHeight: 44,
        justifyContent: 'center'
      }}><Label size={28}>‹</Label></Pressable><ProgressIndicator step={step + 1} total={6} /></View><Label muted size={12} bold>YOUR LEARNING PROFILE · {step + 1} OF 6</Label><Header back={false} title={titles[step]} subtitle={subtitles[step]} />{step === 1 && p.level === 'Ordinary Secondary' && <QuizDropdown label="Pathway" options={Object.keys(pathwaySubjects)} value={p.pathway || 'Natural Sciences'} onChange={pathway => setPreferences({ ...p, pathway, subjects: p.subjects.filter(name => pathwaySubjects[pathway].includes(name)) })} />}{step < 5 ? options.map((value, i) => <ChoiceCard key={value} title={value} icon={step === 0 ? ['🏫', '🏛', '🏛', '🎓'][i] : step === 3 ? icons[subjects.indexOf(value)] : undefined} subtitle={step === 0 ? ['Grades 1–6', 'Forms 1–4', 'Forms 5–6', 'Tertiary education'][i] : undefined} selected={step === 0 ? p.level === value : step === 1 ? p.grade === value : p[key].includes(value)} onPress={() => select(value)} />) : <><Label size={64}>✓</Label><Card><Label bold>{p.level} · {p.grade}</Label><Label muted>{p.goals.join(' · ')}</Label><Label bold>Your subjects</Label><Label muted>{p.subjects.join(', ')}</Label><Label bold>Preferred tools</Label><Label muted>{p.tools.join(', ') || 'Explore at your own pace'}</Label></Card><Label muted>These preferences personalize this demo. Accounts and study tools are coming in later phases.</Label><Button secondary title="Review my choices" onPress={() => router.push('/onboarding?step=0')} /></>}</ScreenContainer>;
}
