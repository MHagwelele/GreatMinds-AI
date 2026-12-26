import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { createQuizServer } from './http.mts';
import { testTransport } from './test-transport.mts';
import { providerEnvelope } from './evaluation-fixture.mts';
import type { LearningAttempt } from '../src/types/learning-attempt.ts';
import type { Quiz, QuestionGrade } from '../src/types/quiz.ts';

test('authenticated quiz journey survives lost responses, backend restart, retry and another account', async () => {
  const owner = randomUUID(), other = randomUUID(), offering = randomUUID(), version = randomUUID();
  const fixture: Quiz = { id:'provider-id',title:'Number practice',durationSeconds:120,scenarios:[
    { id:'one',title:'First reading',description:'Measure three boxes.' }, { id:'two',title:'Second reading',description:'Measure four bags.' }
  ], questions:Array.from({length:5},(_,i) => ({ id:'q'+i,type:'multiple-choice',subject:'Mathematics',topic:'Counting',difficulty:'medium',
    prompt:'What is '+i+' plus one?',choices:[{ id:'a',text:String(i+1) },{ id:'b',text:String(i) }],correctAnswers:['a'],
    explanation:'Add one to the starting number.',scenarioId:i===4 ? undefined : i<2 ? 'one' : 'two' })) };
  type Stored = LearningAttempt & { context:object; owner:string };
  const otherPathway = randomUUID();
  const records = new Map<string,Stored>();
  let calls = 0, loseReceipt = true, allowTopic = false;
  const generations: Record<string,unknown>[] = [];
  const config = {
    apiKey:'mock', foundation:{ url:'https://database.example',publishableKey:'public-fixture',serviceKey:'sb_secret_fixture',fetchImpl:db },
    fetchImpl:async (_url: unknown, init?: RequestInit) => {
      const envelope = JSON.parse(String(init?.body));
      generations.push(JSON.parse(envelope.contents[0].parts[0].text));
      calls++;
      return providerEnvelope(fixture);
    }
  };
  function json(v: unknown,status=200) { return new Response(JSON.stringify(v),{status}); }
  // Persisted PostgREST is a test double. The SQL suite independently exercises
  // constraints, grants, transactions and concurrent sessions on PostgreSQL.
  async function db(url: RequestInfo | URL, init?: RequestInit): Promise<Response> {
    const path = new URL(String(url)).pathname;
    const headers = new Headers(init?.headers);
    const identity = headers.get('authorization') === 'Bearer account-a' ? owner : headers.get('authorization') === 'Bearer account-b' ? other : null;
    if (path.endsWith('/user')) return identity ? json({id:identity}) : json({},401);
    if (path.endsWith('/learner_profiles')) return json([{ learner_id:identity, level_code:'form-2',onboarding_complete:true,preferences:{} }]);
    if (path.endsWith('/current_academic_levels')) return json([{ level_code:'form-2',label:'Form 2',system_code:'zm-cbc',stage:'ordinary',quiz_ready:allowTopic }]);
    if (path.endsWith('/current_subject_offerings')) return json([{ offering_id:offering,version_id:version,edition:'Fixture',pathway_name:null,subject_name:'Mathematics' },
      { offering_id:otherPathway,version_id:version,edition:'Fixture',pathway_name:'Another pathway',subject_name:'Mathematics' }]);
    if (path.endsWith('/current_quiz_topics')) return json(allowTopic ? [{offering_id:offering,topic_id:randomUUID(),topic_name:'Counting',subject_name:'Mathematics',outcomes:['Count objects.']}] : []);
    assert.equal(headers.get('apikey'),'sb_secret_fixture');
    const body = JSON.parse(String(init?.body));
    if (path.endsWith('/issue_learning_quiz')) {
      const q = body.snapshot.quiz;
      assert.equal(q.learner_id,owner);
      assert.equal(q.curriculum_snapshot.version_id,version);
      assert(!JSON.stringify(body.snapshot).includes('private note'));
      records.set(body.attempt_key,{ attemptId:body.attempt_key,number:1,started:'2026-11-24',quiz:{...fixture,id:q.id},
        completed:null,elapsed:null,xp:0,answers:{},checked:{},context:q.curriculum_snapshot,owner });
      return json(null);
    }
    const stored = records.get(body.attempt_key);
    if (!stored || stored.owner!==body.owner_id) return json(null);
    const q = stored.quiz.questions.find(q => q.id===body.question_key);
    switch(path.split('/').pop()) {
      case 'read_learning_attempt': return json(stored);
      case 'read_learning_question': return json({question:q,context:stored.context,scenario:stored.quiz.scenarios.find(s=>s.id===q?.scenarioId),
        answers:stored.answers[body.question_key],evaluation:stored.checked[body.question_key],completed:stored.completed});
      case 'record_learning_answer':
        if (!stored.checked[body.question_key]) { stored.answers[body.question_key]=body.submitted;stored.checked[body.question_key]=body.grade; }
        return json(stored.checked[body.question_key]);
      case 'finish_learning_attempt':
        if (Object.keys(stored.checked).length!==5) return json({},409);
        stored.completed ||= '2026-11-24'; stored.elapsed=body.active_seconds; stored.xp=stored.number===1 ? 32 : 0;
        if (loseReceipt) { loseReceipt=false; throw new Error('simulated lost acknowledgement'); }
        return json(null);
      case 'retry_learning_attempt': {
        const id=randomUUID(); records.set(id,{...stored,attemptId:id,number:2,completed:null,elapsed:null,xp:0,answers:{},checked:{}});return json(id);
      }
      default: throw new Error('Unexpected database call');
    }
  }
  let app = await testTransport(createQuizServer(config));
  const send = (path:string,body:object,token='account-a') => app.fetch(app.origin+'/quiz'+path,{method:'POST',
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)});
  try {
    const settings = { subject:'Mathematics',topic:'Counting',grade:'Forged level',competency:'Unofficial claim',notes:'private note',
      scenarioBased:true,questionCount:5,questionType:'multiple-choice',difficulty:'medium',offeringId:offering };
    assert.equal((await send('',settings,'invalid')).status,401);
    assert.equal((await send('',{...settings,offeringId:'unavailable'})).status,400);
    assert.equal((await send('',{...settings,offeringId:otherPathway})).status,400);
    assert.equal(calls,0);
    const created=await send('',settings);assert.equal(created.status,200);
    const issued = await created.json() as LearningAttempt;
    assert.equal(generations[0].grade,'Form 2');assert.equal(generations[0].competency,undefined);
    assert.equal(typeof generations[0].academicYear,'number');
    assert.equal(generations[0].edition,'Fixture');
    assert(!JSON.stringify(generations[0]).includes(owner));
    assert.equal(issued.quiz.scenarios.length,2);
    assert(issued.quiz.questions.every(q=>!q.correctAnswers.length && !q.explanation && !q.rubric));
    const keys={attemptId:issued.attemptId};
    assert.equal((await send('/open',keys,'account-b')).status,404);
    assert.equal((await send('/finish',{...keys,elapsed:25,xp:5000})).status,400);
    assert.equal((await send('/finish',{...keys,elapsed:25})).status,409);
    for (const [i,q] of issued.quiz.questions.entries()) {
      const response=await send('/answer',{...keys,questionId:q.id,answers:[i ? 'a':'b']});
      assert.equal(response.status,200);
      const grade=await response.json() as QuestionGrade;
      assert.equal(grade.isCorrect,!!i);assert.equal(grade.explanation,fixture.questions[i].explanation);
    }
    assert.equal((await send('/answer',{...keys,questionId:'q0',answers:['a']})).status,409);
    assert.equal((await send('/finish',{...keys,elapsed:25})).status,500);
    await app.close();
    app=await testTransport(createQuizServer(config));
    const replay=await (await send('/finish',{...keys,elapsed:25})).json() as LearningAttempt;
    assert.equal(replay.xp,32);assert.equal(replay.elapsed,25);assert.equal(replay.answers.q0[0],'b');
    assert.equal(replay.quiz.questions[0].correctAnswers[0],'a');
    const retry=await (await send('/retry',keys)).json() as LearningAttempt;
    assert.equal(retry.number,2);assert.equal(retry.xp,0);assert.deepEqual(retry.checked,{});assert.equal(calls,1);
    allowTopic=true;
    assert.equal((await send('',settings)).status,200);
    assert.equal(generations[1].competency,'Count objects.');
  } finally { await app.close(); }
});
