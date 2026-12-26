import { useEffect, useState } from 'react';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Button, Card, ChoiceCard, Header, Label, ProgressIndicator, ScreenContainer, TextField } from '@/components/ui-kit';
import { useApp } from '@/state/app-state';
import { QuizDropdown } from '@/components/quiz-dropdown';
import { learnerData } from '@/services/account';
import { offerings, type Offering } from '@/services/catalogue';
import { parseAcademicLevels, type AcademicLevel } from '@/types/curriculum';

const titles = ['Your learning profile', 'Which year are you in?', 'What brings you here?', 'Which subjects do you study?', 'How do you like to learn?', 'Your learning space is ready'];
export default function Onboarding() {
  const { preferences, complete, saveProfile, signOut } = useApp();
  const params = useLocalSearchParams<{ step?: string }>();
  const [p, setP] = useState(preferences);
  const [step, setStep] = useState(params.step === '0' ? 0 : p.step);
  const [levels, setLevels] = useState<AcademicLevel[]>([]);
  const [choices, setChoices] = useState<Offering[]>([]);
  const [finished,setFinished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    Promise.all([learnerData('rpc/current_academic_levels', {}).then(parseAcademicLevels),
      p.academicLevelCode ? offerings(p.academicLevelCode) : Promise.resolve([])]).then(([rows, subjects]) => {
      if (active) { setError(''); setLevels(rows); setChoices(subjects); }
    }).catch(() => { if (active) setError('Could not load the current catalogue.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [p.academicLevelCode, retry]);
  async function advance() {
    if (busy) return;
    const next = { ...p, displayName: p.displayName.trim(), step: Math.min(5, step + 1) };
    setBusy(true); setError('');
    try {
      if (!complete || step === 5) await saveProfile(next, step === 5);
      if (step === 5) setFinished(true);
      else { setP(next); setStep(next.step); }
    } catch { setError('Could not save your choices. Check your connection and current level, then retry.'); }
    finally { setBusy(false); }
  }
  if (finished && complete) return <Redirect href="/(tabs)/home" />;
  const paths = [...new Set(choices.flatMap(c => c.pathway_name ? [c.pathway_name] : []))];
  const subjectChoices = choices.filter(c => p.pathway ? c.pathway_name === p.pathway : !c.pathway_name);
  const valid = [!!p.displayName.trim(), levels.some(l => l.level_code === p.academicLevelCode), !!p.goals.length,
    p.subjectIds.some(id => choices.some(c => c.offering_id === id)), true, true][step];
  const key = step === 2 ? 'goals' : 'tools';
  const options = step === 2 ? ['Prepare for exams','Improve my grades','Understand difficult topics','Build better study habits'] : ['Quizzes','Flashcards','AI Tutor','Study Plan','Notes Capture'];
  return <ScreenContainer footer={<><Button disabled={busy || loading || !valid} title={busy ? 'Saving…' : step === 5 ? 'Save learning profile' : 'Continue'} onPress={advance} />
    {step > 0 && <Button secondary disabled={busy} title="Previous step" onPress={() => setStep(step - 1)} />}</>}>
    <ProgressIndicator step={step + 1} total={6} /><Label muted>YOUR LEARNING PROFILE · {step + 1} OF 6</Label>
    <Header back={false} title={titles[step]} />
    {loading && <Label muted>Loading curriculum…</Label>}
    {!!error && <><Label>{error}</Label><Button secondary title="Reload catalogue" onPress={() => {setError('');setLoading(true);setRetry(retry + 1);}} /></>}
    {step === 0 && <><TextField label="Display name" maxLength={60} value={p.displayName} onChangeText={displayName => setP({ ...p, displayName })} />
      <Label muted>A nickname is enough. Your profile is private.</Label></>}
    {step === 1 && levels.map(l => <ChoiceCard key={l.level_code} title={l.label} subtitle={l.stage === 'advanced' ? 'A-Level' : l.system_code === 'zm-cbc' ? 'CBC' : 'Previous curriculum'}
      selected={p.academicLevelCode === l.level_code} onPress={() => { if (l.level_code !== p.academicLevelCode) {setLoading(true);setChoices([]);} setP({ ...p, academicLevelCode: l.level_code, grade: l.label,
        level: l.stage === 'advanced' ? 'Advanced Secondary' : 'Ordinary Secondary',
        ...(l.level_code === p.academicLevelCode ? {} : { subjects: [], subjectIds: [], pathway: undefined }) }); }} />)}
    {step === 1 && paths.length > 0 && <QuizDropdown label="Practice pathway" value={p.pathway || 'General practice'}
      options={['General practice', ...paths]} onChange={value => setP({ ...p, pathway:value === 'General practice' ? undefined : value, subjectIds:[],subjects:[] })} />}
    {step === 1 && !loading && !levels.length && <Label>No levels are available for the current academic year.</Label>}
    {(step === 2 || step === 4) && options.map(o => <ChoiceCard key={o} title={o} selected={p[key].includes(o)}
      onPress={() => setP({ ...p, [key]: p[key].includes(o) ? p[key].filter(s => s !== o) : [...p[key],o] })} />)}
    {step === 3 && <><Label muted>Practice subjects can have limited verified syllabus coverage.</Label>
      {subjectChoices.map(c => <ChoiceCard key={c.offering_id} title={c.subject_name} subtitle={[c.pathway_name,c.edition].filter(Boolean).join(' · ')}
        selected={p.subjectIds.includes(c.offering_id)} onPress={() => {
          const ids = p.subjectIds.includes(c.offering_id) ? p.subjectIds.filter(id => id !== c.offering_id) : [...p.subjectIds,c.offering_id];
          setP({ ...p, subjectIds: ids, subjects: [...new Set(choices.filter(c => ids.includes(c.offering_id)).map(c => c.subject_name))] });
        }} />)}{!loading && !subjectChoices.length && <Label>No practice subjects have been configured for this level.</Label>}</>}
    {step === 5 && <Card><Label bold>{p.displayName} · {p.grade}</Label><Label>{p.subjects.join(', ')}</Label><Label muted>{p.goals.join(' · ')}</Label></Card>}
    <Button secondary title={complete ? 'Cancel editing' : 'Sign out'} onPress={() => complete ? router.replace('/(tabs)/profile') : void signOut()} />
  </ScreenContainer>;
}
