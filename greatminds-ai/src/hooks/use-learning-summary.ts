import { useFocusedResource } from './use-focused-resource';
import { learnerData } from '@/services/account';

type Summary = { xp:number; level:number; step:number; remaining:number; streak:number; longest:number; completed:number;
  answered:number; graded:number; correct:number; subjects:{ name:string; answered:number; correct:number }[];
  achievements:string[]; recent:{ id:string; subject:string; topic:string; completed_at:string; xp:number }[] };
const loadSummary = (): Promise<Summary> => learnerData('rpc/learning_summary', {});
export function useLearningSummary() { return useFocusedResource(loadSummary); }
