export const subjects = ['Mathematics', 'English', 'Physics', 'Biology', 'Chemistry', 'ICT', 'Civic Education'];
export const subjectIcons = ['▦', '📖', '⚛', '🌱', '⚗', '💻', '🏛'];
export function gradesForLevel(level: string): string[] {
  if (level === 'Primary School') return Array.from({
    length: 6
  }, (_, i) => `Grade ${i + 1}`);
  if (level === 'Secondary School') return Array.from({
    length: 6
  }, (_, i) => `Grade ${i + 7}`);
  return ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5+', 'Other / postgraduate'];
}
export const dailyTip = 'Practice recalling a concept before looking at your notes. Small, focused sessions help you build understanding.';

// Starter suggestions, not an exhaustive or grade-specific syllabus. Custom topics
// remain available for every subject, including additional learner preferences.
export const subjectTopics: Record<string, readonly string[]> = {
  Mathematics: ['Fractions', 'Algebra', 'Geometry'],
  English: ['Verbs', 'Reading comprehension', 'Sentence structure'],
  Physics: ['Forces and motion', 'Electricity', 'Light'],
  Chemistry: ['Atoms and elements', 'Acids and bases', 'Chemical reactions'],
  Biology: ['Cells', 'Photosynthesis', 'Human nutrition'],
  ICT: ['Computer hardware', 'Computer networks', 'Internet safety'],
  'Civic Education': ['Rights and responsibilities', 'Democracy', 'Citizenship'],
};
