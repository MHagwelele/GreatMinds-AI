-- Reference data is curated by the backend. Only the published catalogue RPCs
-- are accessible without a learner identity.
create table public.curriculum_systems (
  code text primary key,
  name text not null,
  stage text not null check (stage in ('ordinary', 'advanced')),
  rollout_verified_on date
);
create table public.academic_years (
  year integer primary key check (year between 2000 and 2200),
  starts_on date generated always as (make_date(year, 1, 1)) stored,
  ends_before date generated always as (make_date(year + 1, 1, 1)) stored
);
create table public.academic_levels (
  code text primary key,
  system_code text not null references public.curriculum_systems,
  label text not null,
  sort_order smallint not null,
  unique(system_code, label),
  unique(code, system_code)
);
create table public.level_availability (
  year integer not null references public.academic_years,
  level_code text not null references public.academic_levels,
  primary key(year, level_code)
);
create index level_availability_level on public.level_availability(level_code, year);
create table public.curriculum_versions (
  id uuid primary key default gen_random_uuid(),
  system_code text not null references public.curriculum_systems,
  edition text not null,
  unique(system_code, edition),
  unique(id, system_code)
);
create table public.learning_pathways (
  id uuid primary key default gen_random_uuid(),
  system_code text not null references public.curriculum_systems,
  name text not null,
  unique(system_code, name),
  unique(id, system_code)
);
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);
create table public.subject_offerings (
  id uuid primary key default gen_random_uuid(),
  system_code text not null,
  version_id uuid not null,
  level_code text not null,
  subject_id uuid not null references public.subjects,
  pathway_id uuid,
  foreign key (version_id, system_code) references public.curriculum_versions(id, system_code),
  foreign key (level_code, system_code) references public.academic_levels(code, system_code),
  foreign key (pathway_id, system_code) references public.learning_pathways(id, system_code),
  unique nulls not distinct(version_id, level_code, subject_id, pathway_id),
  unique(id, level_code)
);
create index subject_offerings_level on public.subject_offerings(level_code);
create table public.curriculum_sources (
  id uuid primary key default gen_random_uuid(),
  system_code text not null references public.curriculum_systems,
  level_code text,
  subject_id uuid references public.subjects,
  title text not null check (trim(title) <> ''),
  institution text not null check (trim(institution) <> ''),
  edition_or_year text not null check (trim(edition_or_year) <> ''),
  locator text not null check (trim(locator) <> ''),
  verification text not null default 'pending' check (verification in ('pending', 'verified', 'withdrawn')),
  reviewed_on date,
  access_terms text not null check (trim(access_terms) <> ''),
  foreign key (level_code, system_code) references public.academic_levels(code, system_code),
  check (verification = 'pending' or reviewed_on is not null)
);
create table public.topics (
  id uuid primary key default gen_random_uuid(),
  offering_id uuid not null references public.subject_offerings,
  name text not null,
  -- A curriculum reviewer confirms coverage and sufficient references.
  approved_on date,
  unique(offering_id, name),
  unique(id, offering_id)
);
create table public.learning_outcomes (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.topics,
  description text not null check (trim(description) <> ''),
  unique(topic_id, description)
);
create table public.topic_sources (
  topic_id uuid not null references public.topics,
  source_id uuid not null references public.curriculum_sources,
  primary key(topic_id, source_id)
);
create index topic_sources_source on public.topic_sources(source_id);

create schema gm_private;
revoke all on schema gm_private from public, anon, authenticated;

-- This relation is recalculated when a reviewer withdraws a reference.
create view gm_private.reviewed_topics as
select t.id as topic_id, t.name as topic_name, o.id as offering_id, o.level_code,
       s.name as subject_name, t.approved_on, min(r.reviewed_on) as source_reviewed_on
from public.topics t
join public.subject_offerings o on o.id = t.offering_id
join public.subjects s on s.id = o.subject_id
join public.topic_sources link on link.topic_id = t.id
join public.curriculum_sources r on r.id = link.source_id
  and r.system_code = o.system_code
  and (r.level_code is null or r.level_code = o.level_code)
  and (r.subject_id is null or r.subject_id = o.subject_id)
where t.approved_on is not null and r.verification = 'verified'
  and exists (select from public.learning_outcomes lo where lo.topic_id = t.id)
group by t.id, o.id, s.id;

create function gm_private.levels_at(instant timestamptz)
returns table(level_code text, label text, system_code text, stage text, quiz_ready boolean)
language sql stable set search_path = '' as $$
  with local_day as (select (instant at time zone 'Africa/Lusaka')::date as d)
  select l.code, l.label, l.system_code, c.stage, coverage.ready
  from public.level_availability a
  join public.academic_years y using(year)
  join public.academic_levels l on l.code = a.level_code
  join public.curriculum_systems c on c.code = l.system_code
  cross join local_day
  cross join lateral (select exists (
    select from gm_private.reviewed_topics t where t.level_code = l.code
    and greatest(t.approved_on, t.source_reviewed_on) <= d
  ) as ready) coverage
  where d >= y.starts_on and d < y.ends_before
    and (c.stage <> 'advanced' or (c.rollout_verified_on <= d and coverage.ready))
  order by l.sort_order, l.code
$$;
create function public.current_academic_levels()
returns table(level_code text, label text, system_code text, stage text, quiz_ready boolean)
language sql stable security definer set search_path = '' as $$
  select * from gm_private.levels_at(statement_timestamp())
$$;
create function public.current_quiz_topics(selected_level text)
returns table(topic_id uuid, topic_name text, offering_id uuid, subject_name text, outcomes text[])
language sql stable security definer set search_path = '' as $$
  select t.topic_id, t.topic_name, t.offering_id, t.subject_name,
    array(select o.description from public.learning_outcomes o where o.topic_id = t.topic_id order by o.id)
  from gm_private.reviewed_topics t join public.current_academic_levels() l using(level_code)
  where t.level_code = selected_level
    and greatest(t.approved_on, t.source_reviewed_on) <= (statement_timestamp() at time zone 'Africa/Lusaka')::date
  order by t.subject_name, t.topic_name, t.topic_id
$$;
revoke all on function public.current_academic_levels(), public.current_quiz_topics(text) from public, anon, authenticated;
grant execute on function public.current_academic_levels(), public.current_quiz_topics(text) to anon, authenticated, service_role;

do $$
declare rel text;
begin
  foreach rel in array array['curriculum_systems','academic_years','academic_levels','level_availability',
    'curriculum_versions','learning_pathways','subjects','subject_offerings','curriculum_sources',
    'topics','learning_outcomes','topic_sources'] loop
    execute format('alter table public.%I enable row level security', rel);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', rel);
    execute format('grant select, insert, update, delete on public.%I to service_role', rel);
  end loop;
end $$;

-- Unreviewed offerings may still be selected during onboarding. Quiz topics
-- have their own approval gate. Both projections are read-only catalogue data.
create function public.current_subject_offerings(selected_level text)
returns table(offering_id uuid, subject_name text, pathway_name text, version_id uuid, edition text)
language sql stable security definer set search_path = '' as $$
  select o.id, s.name, p.name, v.id, v.edition
  from public.subject_offerings o
  join public.current_academic_levels() l using(level_code)
  join public.subjects s on s.id = o.subject_id
  join public.curriculum_versions v on v.id = o.version_id
  left join public.learning_pathways p on p.id = o.pathway_id
  where o.level_code = selected_level
  order by s.name, p.name, v.edition
$$;
revoke all on function public.current_subject_offerings(text) from public, anon, authenticated;
grant execute on function public.current_subject_offerings(text) to authenticated, anon, service_role;
