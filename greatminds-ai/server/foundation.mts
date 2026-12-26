import preview from './rollout-preview.json' with { type: 'json' };
import { parseAcademicLevels, type AcademicLevel, type LearnerProfile, type QuizTopic } from '../src/types/curriculum.ts';

export type FoundationConfig = { url?: string; fetchImpl?: typeof fetch; serviceKey?: string; publishableKey?: string };
export class FoundationError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function connection(config: FoundationConfig) {
  if (!config.url || !config.publishableKey) throw new FoundationError(503, 'The learner database is not configured.');
  const url = new URL(config.url);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) {
    throw new FoundationError(503, 'Invalid learner database configuration.');
  }
  return { origin: url.origin, key: config.publishableKey };
}

async function query(config: FoundationConfig, path: string, bearer?: string) {
  const { origin, key } = connection(config);
  let response;
  try {
    response = await (config.fetchImpl ?? fetch)(origin + path, { redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { apikey: key, ...(bearer ? { Authorization: bearer } : {}) } });
  } catch { throw new FoundationError(503, 'The learner database is unavailable.'); }
  if (response.status === 401 || response.status === 403) throw new FoundationError(401, 'Sign in to access your learner profile.');
  if (!response.ok) throw new FoundationError(503, 'The learner database is unavailable.');
  return response.json();
}

export function previewLevels(instant: Date): AcademicLevel[] {
  const year = Number(new Intl.DateTimeFormat('en', { timeZone: 'Africa/Lusaka', year: 'numeric' }).format(instant));
  return preview.filter(row => row.years.includes(year)).map(({ years, ...row }) =>
    ({ ...row, stage: 'ordinary', quiz_ready: false }));
}

export async function currentLevels(config: FoundationConfig): Promise<AcademicLevel[]> {
  if (!config.url && !config.publishableKey) return previewLevels(new Date());
  return parseAcademicLevels(await query(config, '/rest/v1/rpc/current_academic_levels'));
}

// Verify the bearer with this project's Auth server, then use that same bearer
// for PostgREST. The caller supplies neither an owner ID nor an elevated key.
export async function verifiedOwner(config: FoundationConfig, bearer?: string): Promise<string> {
  if (!bearer || !/^Bearer [^\s]+$/i.test(bearer)) throw new FoundationError(401, 'Sign in to access your learner profile.');
  const identity = await query(config, '/auth/v1/user', bearer);
  if (typeof identity?.id !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(identity.id)) {
    throw new FoundationError(401, 'Invalid learner identity.');
  }
  return identity.id;
}
export async function ownProfile(config: FoundationConfig, bearer?: string): Promise<LearnerProfile | null> {
  const id = await verifiedOwner(config, bearer);
  const rows = await query(config, '/rest/v1/learner_profiles?select=learner_id,level_code,onboarding_complete,preferences&learner_id=eq.' + id, bearer);
  if (!Array.isArray(rows) || rows.length > 1) throw new FoundationError(502, 'Invalid learner profile response.');
  if (!rows.length) return null;
  const [profile] = rows;
  if (profile?.learner_id !== id || (profile.level_code !== null && typeof profile.level_code !== 'string') ||
    typeof profile.onboarding_complete !== 'boolean' || !profile.preferences || typeof profile.preferences !== 'object' ||
    Array.isArray(profile.preferences)) throw new FoundationError(502, 'Invalid learner profile response.');
  return profile;
}

// Integration point for curriculum-backed generation after a reviewer publishes
// coverage. The existing Phase 2 practice flow keeps its own entry point.
export async function currentQuizTopics(config: FoundationConfig, levelCode: string): Promise<QuizTopic[]> {
  const rows = await query(config, '/rest/v1/rpc/current_quiz_topics?selected_level=' + encodeURIComponent(levelCode));
  if (!Array.isArray(rows) || !rows.every(row => row && typeof row.topic_id === 'string' &&
    typeof row.topic_name === 'string' && typeof row.offering_id === 'string' && typeof row.subject_name === 'string' &&
    Array.isArray(row.outcomes) && row.outcomes.every((outcome: unknown) => typeof outcome === 'string'))) {
    throw new FoundationError(502, 'Invalid curriculum topic response.');
  }
  return rows;
}

type Offering = { offering_id: string; subject_name: string; pathway_name: string | null; version_id: string; edition: string };
export async function currentOfferings(config: FoundationConfig, code: string): Promise<Offering[]> {
  const rows = await query(config, '/rest/v1/rpc/current_subject_offerings?selected_level=' + encodeURIComponent(code));
  if (!Array.isArray(rows) || !rows.every(r => r && ['offering_id','subject_name','version_id','edition'].every(k => typeof r[k] === 'string')))
    throw new FoundationError(502, 'Invalid subject catalogue.');
  return rows;
}
