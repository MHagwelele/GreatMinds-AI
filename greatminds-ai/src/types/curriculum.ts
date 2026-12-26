export type AcademicLevel = {
  level_code: string;
  label: string;
  system_code: string;
  stage: 'ordinary' | 'advanced';
  /** At least one approved topic. Check current_quiz_topics for subject coverage. */
  quiz_ready: boolean;
};
export type QuizTopic = {
  topic_id: string;
  topic_name: string;
  offering_id: string;
  subject_name: string;
  outcomes: string[];
};
export type LearnerProfile = {
  learner_id: string;
  level_code: string | null;
  onboarding_complete: boolean;
  preferences: Record<string, unknown>;
};

export function parseAcademicLevels(value: unknown): AcademicLevel[] {
  if (!Array.isArray(value) || !value.every(row => row &&
    typeof row.level_code === 'string' && typeof row.label === 'string' &&
    typeof row.system_code === 'string' && ['ordinary', 'advanced'].includes(row.stage) &&
    typeof row.quiz_ready === 'boolean')) throw new Error('Invalid academic catalogue.');
  return value;
}
