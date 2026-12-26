import type { Quiz, QuestionGrade } from './quiz';
export type LearningAttempt = {
  attemptId: string;
  number: number;
  started: string;
  quiz: Quiz;
  answers: Record<string,string[]>;
  checked: Record<string,QuestionGrade>;
  completed: string | null;
  elapsed: number | null;
  xp: number;
  levelReached?: number | null;
};
