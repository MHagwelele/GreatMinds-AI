-- Store the approved later transitions. levels_at exposes each row only
-- during its academic year in Lusaka. Curriculum coverage is independent.
insert into public.level_availability(year, level_code) values
  (2028,'form-1'),(2028,'form-2'),(2028,'form-3'),(2028,'form-4'),(2028,'grade-12'),
  (2029,'form-1'),(2029,'form-2'),(2029,'form-3'),(2029,'form-4')
on conflict do nothing;
