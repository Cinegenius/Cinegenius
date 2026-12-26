begin;

-- One aggregate per Berlin calendar day. No event history or identifiers.
create table public.registration_daily_counts (
  day date primary key,
  started integer not null default 0 check (started >= 0),
  input integer not null default 0 check (input >= 0),
  requested integer not null default 0 check (requested >= 0),
  verified integer not null default 0 check (verified >= 0),
  completed integer not null default 0 check (completed >= 0)
);
alter table public.registration_daily_counts enable row level security;
revoke all on table public.registration_daily_counts from public, anon, authenticated, service_role;
grant select on table public.registration_daily_counts to service_role;

-- The backend can only increment one counter by one. A form that crosses
-- midnight still reports its later steps against its original start day.
create function public.increment_registration_daily(p_day date, p_step text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (statement_timestamp() at time zone 'Europe/Berlin')::date;
begin
  if p_day is null or p_day not in (today, today - 1)
     or p_step is null or p_step not in ('started', 'input', 'requested', 'verified', 'completed')
  then
    raise exception 'invalid_registration_step' using errcode = '22023';
  end if;

  -- Keep only the seven reporting dates on each write. No background job.
  delete from public.registration_daily_counts where day < today - 6;
  insert into public.registration_daily_counts as counters
    (day, started, input, requested, verified, completed)
  values (
    p_day, (p_step = 'started')::integer, (p_step = 'input')::integer,
    (p_step = 'requested')::integer, (p_step = 'verified')::integer, (p_step = 'completed')::integer
  )
  on conflict (day) do update set
    started = counters.started + excluded.started,
    input = counters.input + excluded.input,
    requested = counters.requested + excluded.requested,
    verified = counters.verified + excluded.verified,
    completed = counters.completed + excluded.completed;
end;
$$;
revoke all on function public.increment_registration_daily(date, text) from public, anon, authenticated, service_role;
grant execute on function public.increment_registration_daily(date, text) to service_role;

commit;
