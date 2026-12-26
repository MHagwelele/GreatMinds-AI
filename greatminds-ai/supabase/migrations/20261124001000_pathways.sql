-- Existing Form 1–2 practice pathways. All offerings below use the general
-- practice edition. Verified syllabus coverage still requires reviewed sources.
insert into public.learning_pathways(system_code,name) values
 ('zm-cbc','Natural Sciences'),('zm-cbc','Agricultural Science') on conflict do nothing;
insert into public.subject_offerings(system_code,version_id,level_code,subject_id,pathway_id)
select base.system_code,base.version_id,base.level_code,base.subject_id,p.id
from public.subject_offerings base join public.learning_pathways p on base.system_code=p.system_code
join public.subjects s on s.id=base.subject_id join public.curriculum_versions v on v.id=base.version_id
where base.pathway_id is null and base.level_code in ('form-1','form-2') and v.edition='General practice'
  and ((p.name='Natural Sciences' and s.name<>'Agricultural Science') or (p.name='Agricultural Science' and s.name<>'Biology'))
on conflict do nothing;

create function public.set_learner_appearance(appearance text) returns void language plpgsql security definer set search_path='' as $$
begin
  if appearance not in ('light','dark','system') or appearance is null then raise exception 'Invalid appearance'; end if;
  update public.learner_profiles set preferences=jsonb_set(preferences,'{mode}',to_jsonb(appearance)) where learner_id=auth.uid();
end $$;
revoke all on function public.set_learner_appearance(text) from public,anon,service_role;
grant execute on function public.set_learner_appearance(text) to authenticated;
