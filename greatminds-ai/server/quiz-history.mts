import { parseQuiz, type Quiz, type QuizGenerationInput } from '../src/types/quiz.ts';

// Preserve issued IDs and the exact question/marking context. Raw notes stay out of history.
export function quizHistoryRows(learnerId: string, quizId: string, original: Quiz,
  settings: QuizGenerationInput, academic: {
    levelCode?: string; offeringId?: string; topicId?: string; edition?: string;
    academicYear?: number; versionId?: string; systemCode?: string; sourceIds?: string[];
  }) {
  const quiz = parseQuiz(original);
  const owner = { learner_id: learnerId, quiz_id: quizId };
  return {
    quiz: {
      id: quizId, learner_id: learnerId, original_quiz_id: quiz.id, title: quiz.title,
      duration_seconds: quiz.durationSeconds, level_code: academic.levelCode ?? null,
      offering_id: academic.offeringId ?? null, topic_id: academic.topicId ?? null,
      curriculum_snapshot: {
        curriculum: settings.curriculum ?? 'General practice', grade: settings.grade ?? null,
        subject: settings.subject, topic: settings.topic, pathway: settings.pathway ?? null,
        competency: settings.competency ?? null, edition: academic.edition ?? null,
        academic_year: academic.academicYear, version_id: academic.versionId, difficulty: settings.difficulty,
        question_type: settings.questionType, question_count: settings.questionCount, system_code: academic.systemCode ?? null, source_ids: academic.sourceIds ?? [],
      },
    },
    scenarios: quiz.scenarios.map((scenario, position) => ({
      ...owner, scenario_id: scenario.id, position, title: scenario.title,
      description: scenario.description, image_reference: scenario.imageReference ?? null,
    })),
    questions: quiz.questions.map((question, position) => ({
      ...owner, question_id: question.id, position, scenario_id: question.scenarioId ?? null, question,
    })),
  };
}
