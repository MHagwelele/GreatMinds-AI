// Each criterion describes one independently assessable mark.
export type MarkingRubric = {
  criteria: string[];
  allowPartial: boolean;
  caseSensitive: boolean;
};

export type Evaluation = {
  isCorrect: boolean;
  isPartiallyCorrect: boolean;
  marksAwarded: number;
  maximumMarks: number;
  feedback: string;
  explanation: string;
  acceptedAnswer: string;
  confidence: number;
  requiresReview: boolean;
};

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected grading data.');
  return value as Record<string, unknown>;
}

export function gradingText(value: unknown, limit = 2000): string {
  if (typeof value !== 'string' || !value.trim() || value.length > limit || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(value)) {
    throw new Error('Invalid grading text.');
  }
  return value.trim();
}

export function parseRubric(value: unknown): MarkingRubric {
  const r = object(value);
  if (!Array.isArray(r.criteria) || !r.criteria.length || r.criteria.length > 8
      || typeof r.allowPartial !== 'boolean' || typeof r.caseSensitive !== 'boolean') throw new Error('Invalid marking rubric.');
  const criteria = r.criteria.map(point => gradingText(point, 500));
  if (new Set(criteria.map(point => point.toLowerCase())).size !== criteria.length) throw new Error('Duplicate marking criteria.');
  return { criteria, allowPartial: r.allowPartial, caseSensitive: r.caseSensitive };
}

export const maximumMarks = (rubric?: MarkingRubric) => rubric?.criteria.length ?? 1;
export const minimumConfidence = 0.75;

export function parseEvaluation(value: unknown, rubric?: MarkingRubric): Evaluation {
  const e = object(value);
  const maximum = maximumMarks(rubric);
  const marks = e.marksAwarded;
  if (e.maximumMarks !== maximum || typeof marks !== 'number' || !Number.isInteger(marks) || marks < 0 || marks > maximum
      || typeof e.requiresReview !== 'boolean' || typeof e.confidence !== 'number' || !Number.isFinite(e.confidence)
      || e.confidence < 0 || e.confidence > 1 || (e.confidence < minimumConfidence && !e.requiresReview)
      || (e.requiresReview && marks !== 0) || e.isCorrect !== (marks === maximum)
      || e.isPartiallyCorrect !== (marks > 0 && marks < maximum) || (e.isPartiallyCorrect && !rubric?.allowPartial)) {
    throw new Error('Inconsistent evaluation.');
  }
  return { isCorrect: marks === maximum, isPartiallyCorrect: marks > 0 && marks < maximum, marksAwarded: marks,
    maximumMarks: maximum, requiresReview: e.requiresReview, confidence: e.confidence,
    feedback: gradingText(e.feedback), explanation: gradingText(e.explanation, 10000), acceptedAnswer: gradingText(e.acceptedAnswer, 16016) };
}
