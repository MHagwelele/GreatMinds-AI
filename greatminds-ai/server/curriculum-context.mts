import { currentLevels, currentQuizTopics, currentOfferings, FoundationError, type FoundationConfig } from './foundation.mts';
import type { LearnerProfile } from '../src/types/curriculum.ts';
import type { QuizGenerationInput } from '../src/types/quiz.ts';

export async function generationContext(config: FoundationConfig, profile: LearnerProfile, input: QuizGenerationInput, offeringId?: unknown) {
  if (![5,10,15,20].includes(input.questionCount)) throw new FoundationError(400, 'Choose a supported quiz length.');
  const code = profile.level_code;
  if (!code || !profile.onboarding_complete) throw new FoundationError(409, 'Complete your learning profile first.');
  const [levels, offerings, topics] = await Promise.all([currentLevels(config), currentOfferings(config, code), currentQuizTopics(config, code)]);
  const level = levels.find(row => row.level_code === code);
  if (!level) throw new FoundationError(409, 'Confirm an available educational level in your profile.');
  const pathway = profile.preferences.pathway ?? null;
  const matching = offerings.filter(row => row.subject_name === input.subject && row.pathway_name === pathway);
  const offering = offeringId ? matching.find(row => row.offering_id === offeringId) : matching.length === 1 ? matching[0] : undefined;
  if (!offering) throw new FoundationError(400, 'Select an available subject offering.');
  const topic = topics.find(row => row.offering_id === offering.offering_id && row.topic_name === input.topic);
  const academicYear = Number(new Intl.DateTimeFormat('en', { timeZone: 'Africa/Lusaka', year: 'numeric' }).format(new Date()));
  const curriculumName = level.stage === 'advanced' ? 'Zambia A-Level' :
    level.system_code === 'zm-cbc' ? 'Zambia CBC' : 'Zambia previous curriculum';
  const settings = { ...input, academicYear, edition: offering.edition, grade: level.label, level: level.stage === 'ordinary' ? 'Ordinary Secondary' : 'Advanced Secondary',
    pathway: offering.pathway_name ?? undefined, competency: topic?.outcomes.join(' ').slice(0,1500),
    curriculum: curriculumName + (topic ? ' · reviewed topic' : ' · general practice, alignment unverified'),
    scenarioBased: level.system_code === 'zm-cbc' && input.scenarioBased };
  return { settings, academic: { academicYear, levelCode: code, systemCode: level.system_code, edition: offering.edition,
    versionId: offering.version_id, offeringId: offering.offering_id, topicId: topic?.topic_id } };
}
