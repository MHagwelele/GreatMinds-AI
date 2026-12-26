-- Future levels remain available for planning. Only approved year-level pairs
-- appear in the learner catalogue. Existing profiles and snapshots reference levels.
delete from public.level_availability where year in (2028,2029)
and level_code in ('form-1','form-2','form-3','form-4','grade-12');
alter table public.topics add column parent_topic_id uuid;
alter table public.topics add foreign key(parent_topic_id,offering_id) references public.topics(id,offering_id);
alter table public.topics add check(parent_topic_id is distinct from id);

-- Practice choices from the existing product. No outcomes, resources or official
-- coverage are implied by an offering. Reviewers publish those separately.
insert into public.curriculum_versions(system_code,edition)
values ('zm-cbc','General practice'),('zm-legacy','General practice');
insert into public.subjects(name) values ('Mathematics'),('English Language'),('Physics'),('Biology'),
 ('Chemistry'),('Information and Communication Technology'),('Civic Education'),('Agricultural Science')
on conflict(name) do nothing;
insert into public.subject_offerings(system_code,version_id,level_code,subject_id)
select l.system_code,v.id,l.code,s.id from public.academic_levels l
join public.curriculum_versions v on v.system_code=l.system_code and v.edition='General practice'
cross join public.subjects s where exists(select from public.level_availability a where a.level_code=l.code);
