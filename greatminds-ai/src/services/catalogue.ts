import { learnerData } from './account';
import type { QuizTopic } from '@/types/curriculum';

export type Offering = { offering_id: string; subject_name: string; pathway_name: string | null; edition: string };
export function offerings(level: string): Promise<Offering[]> {
  return learnerData('rpc/current_subject_offerings', { selected_level: level });
}
export function topics(level: string): Promise<QuizTopic[]> {
  return learnerData('rpc/current_quiz_topics', { selected_level: level });
}
