import type { AcademicLevel } from '../types/curriculum';
export const subjects = ['Mathematics', 'English Language', 'Physics', 'Biology', 'Chemistry', 'Information and Communication Technology', 'Civic Education'];
export const subjectIcons = ['▦', '📖', '⚛', '🌱', '⚗', '💻', '🏛'];
export function gradesForLevel(level: string, catalogue: AcademicLevel[] = []): string[] {
  if (level === 'Primary School') return Array.from({
    length: 6
  }, (_, i) => `Grade ${i + 1}`);
  if (level === 'Ordinary Secondary' || level === 'Advanced Secondary') {
    const stage = level === 'Ordinary Secondary' ? 'ordinary' : 'advanced';
    return catalogue.filter(row => row.stage === stage).map(row => row.label);
  }
  return ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5+', 'Other / postgraduate'];
}
export const dailyTip = 'Practice recalling a concept before looking at your notes. Small, focused sessions help you build understanding.';

// Starter suggestions, not an exhaustive or grade-specific syllabus. Custom topics
// remain available for every subject, including additional learner preferences.
export const subjectTopics: Record<string, readonly string[]> = {
  Mathematics: ['Fractions', 'Algebra', 'Geometry'],
  'English Language': ['Verbs', 'Reading comprehension', 'Sentence structure'],
  Physics: ['Forces and motion', 'Electricity', 'Light'],
  Chemistry: ['Atoms and elements', 'Acids and bases', 'Chemical reactions'],
  Biology: ['Cells', 'Photosynthesis', 'Human nutrition'],
  'Information and Communication Technology': ['Computer hardware', 'Computer networks', 'Internet safety'],
  'Civic Education': ['Rights and responsibilities', 'Democracy', 'Citizenship'],
};

// Supported practice subjects within each pathway (Framework §4.3.1.2).
export const pathwaySubjects: Record<string, string[]> = {
  'Natural Sciences': subjects,
  'Agricultural Science': [...subjects.filter(name => name !== 'Biology'), 'Agricultural Science'],
};

export function subjectsForProfile(profile: { level: string; grade: string; pathway?: string }) {
  if (profile.level === 'Primary School') {
    return ['Grade 1', 'Grade 2', 'Grade 3'].includes(profile.grade)
      ? ['Literacy and Language', 'Mathematics and Science', 'Creative and Technology Studies']
      : ['Mathematics', 'English Language', 'Science', 'Social Studies', 'Technology Studies'];
  }
  if (profile.level === 'Ordinary Secondary' && profile.pathway && Object.hasOwn(pathwaySubjects, profile.pathway)) {
    return pathwaySubjects[profile.pathway];
  }
  return subjects;
}

// Paraphrased practice targets. Sources and coverage are recorded in PHASE2-FINAL-REPORT.md.
export const practiceTargets = [
  ['Form 1', 'Mathematics', 'Algebraic expressions', 'Represent relationships described in words with algebraic expressions.'],
  ['Form 2', 'Mathematics', 'Simultaneous equations', 'Model two related constraints and interpret their common solution.'],
  ['Form 1', 'Information and Communication Technology', 'ICT tools', 'Choose an appropriate hardware or software tool for an everyday task.'],
  ['Form 2', 'Information and Communication Technology', 'File compression', 'Choose how to compress and extract a folder for transfer.'],
  ['Form 1', 'English Language', 'Reading comprehension', 'Read an original short passage and identify details that support the answer.'],
  ['Form 2', 'English Language', 'Reading for main ideas', 'Skim an original passage to identify its central idea.'],
  ['Form 1', 'Biology', 'Biological organisation', 'Order examples from cells through tissues to organs.'],
  ['Form 2', 'Biology', 'Experimental design', 'Identify the variable to change and the conditions to control in a simple plant growth investigation.'],
  ['Form 1', 'Chemistry', 'Laboratory safety', 'Choose a safe response to an ordinary classroom laboratory situation.'],
  ['Form 2', 'Chemistry', 'Chemical bonding', 'Use a particle description to explain the bonding in a substance.'],
  ['Form 1', 'Physics', 'Physical quantities', 'Select the SI unit for the quantity being measured.'],
  ['Form 2', 'Physics', 'Wave motion', 'Compare the direction of oscillation and travel for two types of waves.'],
  ['Form 1', 'Civic Education', 'Scope of civic education', 'Relate civic participation to an everyday duty in the community.'],
  ['Form 2', 'Civic Education', 'Elections', 'Recognise features of a credible election and explain their importance.'],
] as const;
