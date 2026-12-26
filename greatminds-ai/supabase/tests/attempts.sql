-- Run against an isolated database only. The two open attempts are finalized
-- concurrently by scripts/test-database.sh in independent database sessions.
insert into auth.users values('00000000-0000-4000-8000-000000000041'),('00000000-0000-4000-8000-000000000042');
set role service_role;
do $$
declare
  owner uuid := '00000000-0000-4000-8000-000000000041'; outsider uuid:='00000000-0000-4000-8000-000000000042';
  id uuid; a uuid; q jsonb; questions jsonb; full_grade jsonb; context jsonb;
begin
  for i in 1..2 loop
    id:=gen_random_uuid(); a:=('00000000-0000-4000-8000-00000000004'||(i+2))::uuid;
    context:=jsonb_build_object('grade','Form 1','curriculum','General practice','subject','Math','topic','Numbers');
    q:=jsonb_build_object('id',id,'learner_id',owner,'original_quiz_id','reused-provider-id','title','Numbers','duration_seconds',120,'curriculum_snapshot',context);
    select jsonb_agg(jsonb_build_object('learner_id',owner,'quiz_id',id,'question_id','q'||j,'position',j-1,'question',
      jsonb_build_object('id','q'||j,'type','short-answer','prompt','What is the number?','choices','[]'::jsonb,
        'correctAnswers',jsonb_build_array(j::text),'explanation','Count the items.'))) into questions from generate_series(1,5) j;
    perform public.issue_learning_quiz(jsonb_build_object('quiz',q,'scenarios','[]'::jsonb,'questions',questions),a);
    if public.read_learning_attempt(outsider,a) is not null then raise exception 'cross-owner attempt'; end if;
    if public.read_learning_question(outsider,a,'q1') is not null then raise exception 'cross-owner question'; end if;
    full_grade:=jsonb_build_object('status','correct','marksAwarded',1,'maximumMarks',1,'feedback','Correct','requiresReview',false);
    for j in 1..5 loop
      perform public.record_learning_answer(owner,a,'q'||j,array[j::text],full_grade);
      if public.record_learning_answer(owner,a,'q'||j,array[j::text],full_grade)<>full_grade then raise exception 'lost replay'; end if;
    end loop;
    begin
      perform public.record_learning_answer(owner,a,'q1',array['changed'],full_grade);
      raise exception 'changed answer accepted';
    exception when unique_violation then null; end;
  end loop;
end $$;
reset role;
set role authenticated;
do $$
begin
  if has_function_privilege(current_user,'public.record_learning_answer(uuid,uuid,text,text[],jsonb)','execute')
    or has_function_privilege(current_user,'public.read_learning_question(uuid,uuid,text)','execute')
    or has_function_privilege(current_user,'public.finish_learning_attempt(uuid,uuid,integer)','execute')
    or has_function_privilege(current_user,'public.issue_learning_quiz(jsonb,uuid)','execute')
  then raise exception 'privileged RPC exposed'; end if;
end $$;
