-- Run once in the Supabase SQL editor.
create table jobs (
  po text primary key,
  name text not null,
  due date,
  sample_approved boolean not null default false,
  ship_info_received boolean not null default false,
  created_at timestamptz not null default now()
);

create table progress (
  po text references jobs on delete cascade,
  stage text not null,
  stage_order int not null,
  size text not null,
  size_order int not null,
  ordered int not null,
  done int not null default 0 check (done between 0 and ordered),
  updated_at timestamptz not null default now(),
  primary key (po, stage, size)
);

-- No auth: everyone can read; changes go only through the functions below.
alter table jobs enable row level security;
alter table progress enable row level security;
create policy read_jobs on jobs for select using (true);
create policy read_progress on progress for select using (true);

-- Atomic, so two people counting at once don't overwrite each other.
create function add_count(p_po text, p_stage text, p_size text, p_delta int)
returns void language sql security definer set search_path = public as $$
  update progress set done = greatest(0, least(ordered, done + p_delta)), updated_at = now()
  where po = p_po and stage = p_stage and size = p_size;
$$;

create function set_flag(p_po text, p_flag text, p_value boolean)
returns void language sql security definer set search_path = public as $$
  update jobs set
    sample_approved = case when p_flag = 'sample_approved' then p_value else sample_approved end,
    ship_info_received = case when p_flag = 'ship_info_received' then p_value else ship_info_received end
  where po = p_po;
$$;

-- New job: select create_job('PO#', 'Name', '2026-12-09', '{"S":32,"M":64}');
create function create_job(p_po text, p_name text, p_due date, p_sizes json)
returns void language plpgsql as $$
begin
  insert into jobs (po, name, due) values (p_po, p_name, p_due);
  insert into progress (po, stage, stage_order, size, size_order, ordered)
  select p_po, s.stage, s.n, z.key, z.n, z.value::int
  from unnest(array['Receiving','Front print','Right sleeve','Neck label',
                    'Finishing','Packing','Shipping']) with ordinality s(stage, n)
  cross join json_each_text(p_sizes) with ordinality z(key, value, n);
end $$;
revoke execute on function create_job from public, anon, authenticated;

alter publication supabase_realtime add table jobs, progress;

select create_job('3101402-001', 'Tennessee CFP Bound crew, black', '2026-12-09',
  '{"S":32,"M":64,"L":128,"XL":96,"2XL":64}');
